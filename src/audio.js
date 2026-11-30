import { speechClipFor, recordingUrl } from './speech-catalog.js';

let muted = false;
let audioContext;
let voices = [];
let voicesListenerInstalled = false;
let audioElement;
let unlocked = false;
let pendingClip = null;
let activeClip = null;
let requestId = 0;
let status = { state: 'idle', clipId: null, error: null };
const listeners = new Set();
const activeTones = new Set();

function publish(state, clipId = activeClip?.id ?? null, error = null) {
  status = { state, clipId, error };
  for (const listener of listeners) {
    try { listener({ ...status }); } catch { /* Observers must not break playback. */ }
  }
}

/** Subscribe to playback state; returns an unsubscribe function. */
export function onAudioState(callback) {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);
  try { callback({ ...status }); } catch { /* Ignore observer errors. */ }
  return () => listeners.delete(callback);
}

/** Snapshot for UI controls (state: idle, loading, playing, blocked, error, muted). */
export function audioStatus() { return { ...status }; }

function getSpeechSynthesis() {
  return typeof globalThis !== 'undefined' ? globalThis.speechSynthesis : undefined;
}
function isSlovenianVoice(voice) {
  return typeof voice?.lang === 'string' && /^sl(?:$|[-_])/i.test(voice.lang.trim());
}
function refreshVoices() {
  const synthesis = getSpeechSynthesis();
  if (!synthesis || typeof synthesis.getVoices !== 'function') { voices = []; return voices; }
  try { voices = synthesis.getVoices().filter(isSlovenianVoice); } catch { voices = []; }
  return voices;
}
function ensureVoiceListener() {
  const synthesis = getSpeechSynthesis();
  if (!synthesis || voicesListenerInstalled || typeof synthesis.addEventListener !== 'function') return;
  try { synthesis.addEventListener('voiceschanged', refreshVoices); voicesListenerInstalled = true; } catch { /* Partial API. */ }
}

function ensureAudioElement() {
  if (audioElement) return audioElement;
  if (typeof globalThis.Audio !== 'function') return null;
  try {
    audioElement = new globalThis.Audio();
    audioElement.preload = 'none';
    audioElement.addEventListener?.('ended', () => {
      if (activeClip && audioElement?.ended) { activeClip = null; publish('idle', null); }
    });
    audioElement.addEventListener?.('error', () => {
      if (activeClip) failActive('Unable to load audio recording.');
    });
    return audioElement;
  } catch { return null; }
}

function failActive(message) {
  const clip = activeClip;
  if (!clip) return;
  activeClip = null;
  if (pendingClip?.request === clip.request) pendingClip = null;
  publish('error', clip.id, message);
}

function playClip(clip) {
  if (!clip || muted) return false;
  const element = ensureAudioElement();
  if (!element) { publish('error', clip.id, 'Audio playback is unavailable.'); return false; }
  const request = ++requestId;
  pendingClip = { ...clip, request };
  try {
    element.pause();
    try { element.currentTime = 0; } catch { /* Metadata may not be loaded. */ }
    element.src = recordingUrl(clip.id);
    if (typeof element.load === 'function') element.load();
    activeClip = { ...clip, request };
    publish('loading', clip.id);
    const result = element.play();
    if (result && typeof result.then === 'function') {
      result.then(() => {
        if (request !== requestId || muted || activeClip?.request !== request) return;
        unlocked = true;
        pendingClip = null;
        publish('playing', clip.id);
      }).catch(error => {
        if (request !== requestId || activeClip?.request !== request) return;
        activeClip = null;
        const blocked = error?.name === 'NotAllowedError' || error?.name === 'AbortError';
        pendingClip = blocked ? { ...clip, request } : null;
        publish(blocked ? 'blocked' : 'error', clip.id, error?.message || 'Tap to play audio.');
      });
    } else {
      unlocked = true;
      pendingClip = null;
      publish('playing', clip.id);
    }
    return true;
  } catch (error) {
    if (pendingClip?.request === request) pendingClip = { ...clip, request };
    activeClip = null;
    publish('error', clip.id, error?.message || 'Unable to play audio.');
    return false;
  }
}

/** Play the locally bundled recording for a known catalog phrase. */
export function speak(text) {
  if (muted || typeof text !== 'string' || !text.trim()) return false;
  const clip = speechClipFor(text);
  if (!clip) return false;
  return playClip(clip);
}

export function hasBundledAudio() {
  return typeof globalThis.Audio === 'function' || Boolean(globalThis.document?.createElement);
}

/** Call directly from a trusted pointerdown/keydown/click handler. */
export function unlockAudio() {
  if (muted) return false;
  const element = ensureAudioElement();
  if (!element) return false;
  // A silent WAV play is initiated synchronously in the gesture. No delayed
  // callback changes mute/source, so it cannot race a requested recording.
  if (!unlocked) {
    try {
      element.pause();
      element.muted = true;
      // Valid 8-bit PCM with 80 ms of silence, not an empty WAV header.
      element.src = 'data:audio/wav;base64,' + btoa('RIFF' + String.fromCharCode(164,2,0,0) + 'WAVEfmt ' + String.fromCharCode(16,0,0,0,1,0,1,0,64,31,0,0,64,31,0,0,1,0,8,0) + 'data' + String.fromCharCode(128,2,0,0) + String.fromCharCode(128).repeat(640));
      const priming = element.play();
      element.pause();
      element.muted = false;
      if (priming && typeof priming.catch === 'function') priming.catch(() => {});
      unlocked = true;
    } catch {
      try { element.muted = false; } catch { /* Ignore. */ }
    }
  }
  const latest = pendingClip;
  if (latest && !muted) return playClip(latest);
  return true;
}

export function hasSlovenianVoice() {
  ensureVoiceListener();
  return refreshVoices().length > 0;
}

export function setMuted(value) {
  muted = Boolean(value);
  if (muted) {
    stopAudio();
    publish('muted', null);
  } else if (status.state === 'muted') publish('idle', null);
}
export function isMuted() { return muted; }

/** Play a quiet, short feedback tone using Web Audio when supported. */
export function playTone(kind) {
  if (muted) return false;
  const patterns = {
    tap: [{ frequency: 520, duration: 0.055, gain: 0.035 }],
    success: [{ frequency: 660, duration: 0.09, gain: 0.045 }, { frequency: 880, duration: 0.13, gain: 0.045, offset: 0.085 }],
    complete: [{ frequency: 523.25, duration: 0.11, gain: 0.04 }, { frequency: 659.25, duration: 0.11, gain: 0.04, offset: 0.1 }, { frequency: 783.99, duration: 0.18, gain: 0.04, offset: 0.2 }],
  };
  const notes = patterns[kind];
  if (!notes) return false;
  try {
    if (!audioContext) {
      const Constructor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (typeof Constructor !== 'function') return false;
      audioContext = new Constructor();
    }
    const context = audioContext;
    if (context.state === 'closed') return false;
    if (context.state === 'suspended' && typeof context.resume === 'function') {
      const resumed = context.resume();
      if (resumed?.catch) resumed.catch(() => {});
    }
    const start = context.currentTime;
    for (const note of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      activeTones.add(oscillator);
      oscillator.addEventListener?.('ended', () => activeTones.delete(oscillator));
      const beginsAt = start + (note.offset ?? 0);
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note.frequency, beginsAt);
      gain.gain.setValueAtTime(0.0001, beginsAt);
      gain.gain.exponentialRampToValueAtTime(note.gain, beginsAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, beginsAt + note.duration);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(beginsAt); oscillator.stop(beginsAt + note.duration + 0.01);
    }
    return true;
  } catch { return false; }
}

export function stopAudio() {
  requestId++;
  pendingClip = null;
  activeClip = null;
  try { audioElement?.pause(); if (audioElement) audioElement.currentTime = 0; } catch { /* Ignore partial media APIs. */ }
  for (const tone of activeTones) { try { tone.stop(); } catch { /* Already stopped. */ } }
  activeTones.clear();
  try { getSpeechSynthesis()?.cancel?.(); } catch { /* Optional compatibility API. */ }
  if (!muted) publish('idle', null);
}
