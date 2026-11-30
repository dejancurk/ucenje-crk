let muted = false;
let audioContext;
let voices = [];
let voicesListenerInstalled = false;

function getSpeechSynthesis() {
  return typeof globalThis !== 'undefined' ? globalThis.speechSynthesis : undefined;
}

function isSlovenianVoice(voice) {
  return typeof voice?.lang === 'string' && /^sl-si(?:$|[-_])/i.test(voice.lang.trim());
}

function refreshVoices() {
  const synthesis = getSpeechSynthesis();
  if (!synthesis || typeof synthesis.getVoices !== 'function') {
    voices = [];
    return voices;
  }
  try {
    voices = synthesis.getVoices().filter(isSlovenianVoice);
  } catch {
    voices = [];
  }
  return voices;
}

function ensureVoiceListener() {
  const synthesis = getSpeechSynthesis();
  if (!synthesis || voicesListenerInstalled || typeof synthesis.addEventListener !== 'function') return;
  try {
    synthesis.addEventListener('voiceschanged', refreshVoices);
    voicesListenerInstalled = true;
  } catch {
    // Some partial Web Speech implementations expose methods that can throw.
  }
}

/** Speak only when the browser supplies a real Slovenian (sl-SI) voice. */
export function speak(text) {
  if (muted || typeof text !== 'string' || !text.trim()) return false;
  const synthesis = getSpeechSynthesis();
  if (!synthesis || typeof synthesis.speak !== 'function') return false;

  ensureVoiceListener();
  const available = refreshVoices();
  const voice = available.find((candidate) => candidate.default) ?? available[0];
  if (!voice) return false;

  try {
    const Utterance = globalThis.SpeechSynthesisUtterance;
    if (typeof Utterance !== 'function') return false;
    const utterance = new Utterance(text);
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.rate = 0.75;
    synthesis.cancel?.();
    synthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function hasSlovenianVoice() {
  ensureVoiceListener();
  return refreshVoices().length > 0;
}

export function setMuted(value) {
  muted = Boolean(value);
  if (muted) stopAudio();
}

export function isMuted() {
  return muted;
}

/** Play a quiet, short feedback tone using Web Audio when supported. */
export function playTone(kind) {
  if (muted) return false;
  const patterns = {
    tap: [{ frequency: 520, duration: 0.055, gain: 0.035 }],
    success: [
      { frequency: 660, duration: 0.09, gain: 0.045 },
      { frequency: 880, duration: 0.13, gain: 0.045, offset: 0.085 },
    ],
    complete: [
      { frequency: 523.25, duration: 0.11, gain: 0.04 },
      { frequency: 659.25, duration: 0.11, gain: 0.04, offset: 0.1 },
      { frequency: 783.99, duration: 0.18, gain: 0.04, offset: 0.2 },
    ],
  };
  const notes = patterns[kind];
  if (!notes) return false;

  try {
    if (!audioContext) {
      const AudioContextConstructor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (typeof AudioContextConstructor !== 'function') return false;
      audioContext = new AudioContextConstructor();
    }
    const context = audioContext;
    if (context.state === 'closed') return false;
    if (context.state === 'suspended' && typeof context.resume === 'function') {
      const resumed = context.resume();
      if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
    }
    const start = context.currentTime;
    for (const note of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const beginsAt = start + (note.offset ?? 0);
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note.frequency, beginsAt);
      gain.gain.setValueAtTime(0.0001, beginsAt);
      gain.gain.exponentialRampToValueAtTime(note.gain, beginsAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, beginsAt + note.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(beginsAt);
      oscillator.stop(beginsAt + note.duration + 0.01);
    }
    return true;
  } catch {
    return false;
  }
}

export function stopAudio() {
  const synthesis = getSpeechSynthesis();
  try {
    synthesis?.cancel?.();
  } catch {
    // Ignore unavailable or partially implemented speech APIs.
  }
}
