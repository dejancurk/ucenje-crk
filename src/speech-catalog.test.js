import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LETTERS } from './content.js';
import { SPEECH_CLIPS, speechClipFor, recordingUrl, letterId } from './speech-catalog.js';

test('speech catalogue has unique, portable names and complete Slovenian letter coverage', () => {
  assert.equal(new Set(SPEECH_CLIPS.map(c => c.id)).size, SPEECH_CLIPS.length);
  assert.equal(new Set(SPEECH_CLIPS.map(c => c.text)).size, SPEECH_CLIPS.length);
  for (const clip of SPEECH_CLIPS) {
    assert.match(clip.id, /^[a-z0-9-]+$/);
    assert.equal(speechClipFor(clip.text)?.id, clip.id);
  }
  for (const l of LETTERS) {
    for (const prefix of ['word', 'letter', 'find', 'match', 'trace', 'hint-letter', 'hint-picture', 'correct', 'reward']) {
      assert.ok(SPEECH_CLIPS.some(c => c.id === `${prefix}-${letterId(l.upper)}`));
    }
    assert.ok(speechClipFor(l.word));
    assert.ok(speechClipFor(`Katera črka se sliši na začetku besede ${l.word}? ${l.word}.`));
  }
  assert.equal(speechClipFor(null), null);
  assert.equal(speechClipFor('not recorded'), null);
  assert.equal(recordingUrl('word-a', '/ucenje-crk/'), '/ucenje-crk/audio/sl/word-a.mp3');
  assert.equal(recordingUrl('word-a', './'), './audio/sl/word-a.mp3');
});

test('all literal spoken instructions used by the UI have a bundled recording', () => {
  for (const file of ['main.js', 'games.js']) {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8');
    for (const match of code.matchAll(/(?:trySpeak|speak)\('([^']+)'\)/g)) {
      assert.ok(speechClipFor(match[1]), `${file}: missing phrase ${match[1]}`);
    }
  }
});

test('every catalogue entry has a nonempty MP3 file committed with the game', () => {
  const manifest=JSON.parse(readFileSync(new URL('../public/audio/sl/manifest.json',import.meta.url),'utf8'));
  assert.equal(manifest.clips.length,SPEECH_CLIPS.length);
  for (const clip of SPEECH_CLIPS) {
    const path = new URL(`../public/audio/sl/${clip.id}.mp3`, import.meta.url);
    assert.ok(existsSync(path), `Missing ${clip.id}.mp3`);
    const bytes = readFileSync(path);
    assert.ok(bytes.length > 250, `${clip.id}.mp3 is too small`);
    assert.ok(bytes.subarray(0, 3).toString() === 'ID3' || bytes[0] === 0xff, `${clip.id}.mp3 has no MP3 header`);
    const entry=manifest.clips.find(item=>item.id===clip.id);
    assert.equal(entry?.bytes,bytes.length,`${clip.id}.mp3 size does not match manifest`);
    assert.ok(entry.durationSeconds>0,`${clip.id}.mp3 has no valid duration`);
  }
});
