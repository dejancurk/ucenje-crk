import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  speak, hasSlovenianVoice, hasBundledAudio, unlockAudio, setMuted, isMuted,
  playTone, stopAudio, audioStatus, onAudioState,
} from './audio.js';

const keys = ['Audio', 'AudioContext', 'webkitAudioContext', 'speechSynthesis', 'SpeechSynthesisUtterance'];
const original = Object.fromEntries(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
let sharedAudio;
function restore() {
  for (const key of keys) {
    if (original[key]) Object.defineProperty(globalThis, key, original[key]);
    else delete globalThis[key];
  }
  setMuted(false);
  stopAudio();
}

test('unsupported browser APIs remain safe and bundled capability is independent of voices', () => {
  try {
    delete globalThis.Audio;
    delete globalThis.speechSynthesis;
    setMuted(false);
    assert.equal(hasBundledAudio(), false);
    assert.equal(hasSlovenianVoice(), false);
    assert.equal(speak('Živjo! Pritisni veliki oranžni trikotnik in začniva. Spodaj lahko izbereš tudi svojo igro.'), false);
    assert.equal(unlockAudio(), false);
    assert.equal(playTone('success'), false);
  } finally { restore(); }
});

test('known phrase uses local recording without speech synthesis', async () => {
  const instances = [];
  class MockAudio {
    constructor() { this.calls = []; this.listeners = {}; instances.push(this); sharedAudio = this; }
    addEventListener(name, fn) { this.listeners[name] = fn; }
    pause() { this.calls.push('pause'); }
    load() { this.calls.push('load'); }
    play() { this.calls.push('play'); return Promise.resolve(); }
  }
  try {
    globalThis.Audio = MockAudio;
    delete globalThis.speechSynthesis;
    setMuted(false);
    assert.equal(hasBundledAudio(), true);
    assert.equal(speak('Živjo! Pritisni veliki oranžni trikotnik in začniva. Spodaj lahko izbereš tudi svojo igro.'), true);
    await Promise.resolve();
    assert.equal(instances.length, 1);
    assert.equal(instances[0].preload, 'none');
    assert.match(instances[0].src, /audio\/sl\/home-help\.mp3$/);
    assert.equal(audioStatus().state, 'playing');
    assert.equal(hasSlovenianVoice(), false);
  } finally { restore(); }
});

test('mute cancels playback; latest request wins and stop clears pending work', async () => {
  const audio = sharedAudio;
  try {
    globalThis.Audio = function MockAudio() {};
    setMuted(false);
    const first = 'Živjo! Pritisni veliki oranžni trikotnik in začniva. Spodaj lahko izbereš tudi svojo igro.';
    const second = 'Izberi črko s sliko. Dotakni se kartice in začniva.';
    speak(first);
    speak(second);
    assert.match(audio.src, /letters-help\.mp3$/);
    await Promise.resolve();
    assert.equal(audioStatus().clipId, 'letters-help');
    setMuted(true);
    assert.equal(isMuted(), true);
    assert.equal(audioStatus().state, 'muted');
    assert.equal(speak(first), false);
    setMuted(false);
    assert.equal(speak('not in catalog'), false);
    stopAudio();
    assert.equal(audioStatus().state, 'idle');
  } finally { restore(); }
});

test('rejected play is observable and unlock retries latest pending recording', async () => {
  let reject = true;
  const audio = sharedAudio;
  try {
    audio.play = () => reject ? Promise.reject(Object.assign(new Error('gesture required'),{name:'NotAllowedError'})) : Promise.resolve();
    setMuted(false);
    const updates = [];
    const off = onAudioState(state => updates.push(state.state));
    speak('Izberi črko s sliko. Dotakni se kartice in začniva.');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(audioStatus().state, 'blocked');
    reject = false;
    assert.equal(unlockAudio(), true);
    await Promise.resolve();
    assert.equal(audioStatus().state, 'playing');
    assert.ok(updates.includes('blocked'));
    off();
  } finally { restore(); }
});

test('media loading errors are observable and Slovenian voice accepts language variants', async () => {
  try {
    globalThis.Audio = class MockAudio { constructor() { this.listeners = {}; } addEventListener(name, fn) { this.listeners[name] = fn; } pause() {} load() {} play() { return Promise.resolve(); } };
    globalThis.speechSynthesis = { getVoices: () => [{ lang: 'sl_SI' }] };
    assert.equal(hasSlovenianVoice(), true);
    setMuted(false);
    speak('Izberi črko s sliko. Dotakni se kartice in začniva.');
    await Promise.resolve();
    sharedAudio.listeners.error();
    assert.equal(audioStatus().state,'error');
    assert.equal(playTone('unknown'), false);
    assert.equal(typeof audioStatus().state, 'string');
    stopAudio();
    assert.equal(audioStatus().state, 'idle');
  } finally { restore(); }
});

test('unsupported media is an error rather than an autoplay permission warning',async()=>{
  const audio=sharedAudio;
  try{
    audio.play=()=>Promise.reject(Object.assign(new Error('unsupported file'),{name:'NotSupportedError'}));
    speak('avto');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(audioStatus().state,'error');
    stopAudio();
  }finally{audio.play=()=>Promise.resolve();restore();}
});

test('a rejected older request cannot replace the latest clip state',async()=>{
  const audio=sharedAudio;
  let rejectFirst;
  let resolveSecond;
  try{
    audio.play=()=>new Promise((resolve,reject)=>{rejectFirst=reject;});
    speak('avto');
    audio.play=()=>new Promise(resolve=>{resolveSecond=resolve;});
    speak('žaba');
    resolveSecond();await Promise.resolve();
    rejectFirst(Object.assign(new Error('old request aborted'),{name:'AbortError'}));
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(audioStatus().state,'playing');
    assert.equal(audioStatus().clipId,'word-z-caron');
  }finally{audio.play=()=>Promise.resolve();restore();}
});
