import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, LETTERS, MODES, STICKERS } from './content.js';

const alphabet = ['A', 'B', 'C', 'Č', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'Š', 'T', 'U', 'V', 'Z', 'Ž'];

test('letters cover the Slovenian alphabet with matching lowercase and word initials', () => {
  assert.deepEqual(LETTERS.map(({ upper }) => upper), alphabet);
  for (const { upper, lower, word, emoji, color } of LETTERS) {
    assert.equal(lower, upper.toLocaleLowerCase('sl-SI'));
    assert.equal(word[0].toLocaleUpperCase('sl-SI'), upper, `${word} should start with ${upper}`);
    assert.ok(emoji);
    assert.match(color, /^#[\da-f]{6}$/i);
  }
});

test('five groups partition the alphabet into five letters each', () => {
  assert.equal(GROUPS.length, 5);
  const grouped = GROUPS.flatMap(({ letters }) => letters);
  assert.ok(GROUPS.every(({ letters }) => letters.length === 5));
  assert.deepEqual(grouped, alphabet);
});

test('mode definitions and animal sticker collection meet the app contract', () => {
  assert.deepEqual(MODES.map(({ id }) => id), ['find', 'match', 'sound', 'trace', 'memory']);
  assert.ok(STICKERS.length >= 10);
  assert.equal(new Set(STICKERS.map(({ id }) => id)).size, STICKERS.length);
});
