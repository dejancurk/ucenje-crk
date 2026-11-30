#!/usr/bin/env node
// Generate the bundled Slovenian speech recordings with local Piper TTS.
// Downloads and intermediate WAVs stay outside the repository.
import { spawn } from 'node:child_process';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPEECH_CLIPS } from '../src/speech-catalog.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(projectRoot, 'public', 'audio', 'sl');
const tempRoot = process.env.PIPER_CACHE_DIR || path.join(process.env.LOCALAPPDATA || process.env.TEMP || '.', 'Temp', 'opencode', 'slovenian-tts');
const model = process.env.PIPER_MODEL || path.join(tempRoot, 'sl_SI-artur-medium.onnx');
const config = process.env.PIPER_CONFIG || `${model}.json`;
const piper = process.env.PIPER_EXE || path.join(tempRoot, 'piper', 'piper', 'piper.exe');
const ffmpeg = process.env.FFMPEG_EXE || path.join(tempRoot, 'tools', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const wavDir = path.join(tempRoot, 'wav');
const limitArg = process.argv.find(arg => arg.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : SPEECH_CLIPS.length;

if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit must be a positive integer');
if (new Set(SPEECH_CLIPS.map(({ id }) => id)).size !== SPEECH_CLIPS.length) throw new Error('Speech catalog contains duplicate IDs');

async function ensureFile(file, label) {
  try {
    if ((await stat(file)).size > 0) return;
  } catch {}
  throw new Error(`${label} not found or empty: ${file}`);
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, ...options });
    let stderr = '';
    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', data => { stderr += data; });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error(`${path.basename(command)} exited ${code}: ${stderr.trim()}`)));
  });
}

await Promise.all([ensureFile(piper, 'Piper executable'), ensureFile(model, 'Piper model'), ensureFile(config, 'Piper model config'), ensureFile(ffmpeg, 'FFmpeg')]);
await Promise.all([mkdir(outputDir, { recursive: true }), mkdir(wavDir, { recursive: true })]);

const clips = SPEECH_CLIPS.slice(0, limit);
const entries = clips.map(({ id, text, spokenText }) => {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Unsafe clip ID: ${id}`);
  const wav = path.join(wavDir, `${id}.wav`);
  return { id, wav, input: JSON.stringify({ text: spokenText || text, output_file: wav }) };
});

await new Promise((resolve, reject) => {
  const child = spawn(piper, ['--model', model, '--config', config, '--json-input', '--length_scale', process.env.PIPER_LENGTH_SCALE || '1.25', '--sentence_silence', '0.18', '--quiet'], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', data => { stderr += data; });
  child.once('error', reject);
  child.once('close', code => code === 0 ? resolve() : reject(new Error(`Piper exited ${code}: ${stderr.trim()}`)));
  for (const entry of entries) child.stdin.write(`${entry.input}\n`, 'utf8');
  child.stdin.end();
});

for (const { id, wav } of entries) {
  await ensureFile(wav, `Generated WAV for ${id}`);
  const mp3 = path.join(outputDir, `${id}.mp3`);
  await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '22050', '-codec:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '0', mp3]);
  await ensureFile(mp3, `Generated MP3 for ${id}`);
}

const generated = await Promise.all(entries.map(async ({ id }) => {
  const file = path.join(outputDir, `${id}.mp3`);
  const size = (await stat(file)).size;
  const probe = await new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, ['-hide_banner', '-i', file], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', data => { stderr += data; });
    child.once('error', reject);
    child.once('close', () => {
      const duration = stderr.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (!duration) return reject(new Error(`Could not read MP3 duration: ${file}`));
      resolve(Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]));
    });
  });
  if (size === 0 || probe <= 0) throw new Error(`Invalid MP3: ${file}`);
  return { id, size, duration: probe };
}));

const audioFiles = (await readdir(outputDir)).filter(name => name.endsWith('.mp3'));
if (limit === SPEECH_CLIPS.length && audioFiles.length !== SPEECH_CLIPS.length) {
  throw new Error(`Expected ${SPEECH_CLIPS.length} MP3 files, found ${audioFiles.length}`);
}
console.log(`Generated ${generated.length}/${SPEECH_CLIPS.length} clips; ${generated.reduce((sum, item) => sum + item.size, 0)} bytes; ${generated.reduce((sum, item) => sum + item.duration, 0).toFixed(1)} seconds total.`);

if (limit === SPEECH_CLIPS.length) {
  const credits = `# Slovenian audio credits\n\nAll bundled recordings in this directory are synthetic speech generated locally from the project's src/speech-catalog.js using Piper. Audio is generated from each clip's spokenText when present, otherwise its text; the catalogue wording was not changed.\n\n- Voice: Slovenian sl_SI-artur-medium, trained by ppisljar.\n- Voice/model source: [rhasspy/piper-voices, sl/sl_SI/artur/medium](https://huggingface.co/rhasspy/piper-voices/tree/main/sl/sl_SI/artur/medium).\n- Voice dataset: [ppisljar/artur_studio_tts](https://huggingface.co/datasets/ppisljar/artur_studio_tts/).\n- Model card states the dataset is licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). Attribution: ppisljar; Slovenian Artur studio speech dataset.\n- Synthesis: local Piper release 2023.11.14-2; no cloud TTS service used. Encoding: mono MP3, 22,050 Hz, 48 kbit/s.\n- These recordings are generated speech, not recordings of the game's author or a human performer.\n`;
  await writeFile(path.join(outputDir, 'credits.md'), credits, 'utf8');
  await writeFile(path.join(outputDir, 'manifest.json'), `${JSON.stringify({ voice: 'sl_SI-artur-medium', sampleRateHz: 22050, bitrateKbps: 48, clips: generated.map(({ id, size, duration }) => ({ id, file: `${id}.mp3`, bytes: size, durationSeconds: Number(duration.toFixed(3)) })) }, null, 2)}\n`, 'utf8');
}
