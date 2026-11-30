export const STORAGE_KEY = 'sovicin-vrtec-v1';
const alphabet = [...'ABCČDEFGHIJKLMNOPRSŠTUVZŽ'];
const modes = ['find', 'match', 'sound', 'trace', 'memory'];
export function freshState() {
  return { version: 1, muted: false, letters: {}, stickers: [], sessions: 0, rounds: 0, lastPlayed: null };
}
export function readState(storage) {
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY));
    if (!raw || raw.version !== 1) return freshState();
    const state = freshState();
    state.muted = raw.muted === true;
    state.sessions = safeCount(raw.sessions);
    state.rounds = safeCount(raw.rounds);
    state.lastPlayed = typeof raw.lastPlayed === 'string' && !Number.isNaN(Date.parse(raw.lastPlayed)) ? raw.lastPlayed : null;
    state.stickers = Array.isArray(raw.stickers) ? [...new Set(raw.stickers.filter(id => typeof id === 'string'))].slice(0, 100) : [];
    for (const upper of alphabet) {
      const p = raw.letters?.[upper];
      if (!p || typeof p !== 'object') continue;
      const completed = safeCount(p.completed);
      state.letters[upper] = { completed, attempts: Math.max(completed, safeCount(p.attempts)), modes: Array.isArray(p.modes) ? [...new Set(p.modes.filter(m => modes.includes(m)))] : [] };
    }
    return state;
  } catch { return freshState(); }
}
function safeCount(value) { return Number.isSafeInteger(value) && value >= 0 ? Math.min(value, 1000000) : 0; }
export function writeState(state, storage) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}
export function recordRound(state, upper, mode, attempts = 1) {
  if (!alphabet.includes(upper) || !modes.includes(mode)) return state;
  const previous = state.letters[upper] || { completed: 0, attempts: 0, modes: [] };
  return { ...state, rounds: state.rounds + 1, lastPlayed: new Date().toISOString(), letters: { ...state.letters,
    [upper]: { completed: previous.completed + 1, attempts: previous.attempts + Math.max(1, safeCount(attempts)), modes: [...new Set([...previous.modes, mode])] }
  } };
}
export function finishSession(state, stickers) {
  const next = stickers.find(s => !state.stickers.includes(s.id));
  return { state: { ...state, sessions: state.sessions + 1, stickers: next ? [...state.stickers, next.id] : [...state.stickers] }, sticker: next || null };
}
export function groupUnlocked(state, groups, index) {
  return index === 0 || groups.slice(0, index).every(g => g.letters.every(l => state.letters[l]?.completed > 0));
}
export function levelFor(state, upper) {
  const p = state.letters[upper];
  if (!p || p.completed < 2 || p.attempts / p.completed > 1.7) return 1;
  return p.completed < 5 ? 2 : 3;
}
