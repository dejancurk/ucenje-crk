import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshState, readState, writeState, recordRound, finishSession, groupUnlocked, levelFor } from './state.js';
test('storage failures and malformed state are safe', () => {
  assert.deepEqual(readState({ getItem() { throw Error(); } }), freshState());
  assert.equal(writeState(freshState(), { setItem() { throw Error(); } }), false);
  const s = readState({ getItem: () => JSON.stringify({version:1, sessions:-4, rounds:'x', letters:{A:{completed:2,attempts:1,modes:['find','oops','find']}}}) });
  assert.equal(s.sessions, 0); assert.equal(s.rounds, 0);
  assert.deepEqual(s.letters.A, {completed:2, attempts:2, modes:['find']});
});
test('rounds and stickers are immutable and unique', () => {
  const original = freshState();
  const next = recordRound(original, 'Č', 'find', 2);
  assert.equal(next.rounds, 1); assert.equal(original.rounds, 0);
  assert.equal(next.letters.Č.attempts, 2);
  const stickers = [{id:'owl'}, {id:'fox'}];
  const a = finishSession(next, stickers); const b = finishSession(a.state, stickers); const c = finishSession(b.state, stickers);
  assert.equal(a.sticker.id, 'owl'); assert.equal(b.sticker.id, 'fox'); assert.equal(c.sticker, null);
  assert.equal(c.state.stickers.length, 2);
});
test('path unlock and adaptive levels', () => {
  const groups = [{letters:['A','B']},{letters:['C']}];
  let s = freshState();
  assert.equal(groupUnlocked(s, groups, 0), true); assert.equal(groupUnlocked(s, groups, 1), false);
  for (let i=0;i<3;i++) s = recordRound(s, 'A', 'find');
  assert.equal(levelFor(s, 'A'), 2);
  s = recordRound(s, 'B', 'find'); assert.equal(groupUnlocked(s, groups, 1), true);
  s = recordRound(s, 'A', 'find', 9); assert.equal(levelFor(s, 'A'), 1);
});
