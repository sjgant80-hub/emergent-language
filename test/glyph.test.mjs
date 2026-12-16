import test from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABET, MIN_LEN, MAX_LEN, normalize, isWellFormed, glyphCount, codeToToken, isAllMutation } from '../src/glyph.mjs';

test('alphabet is the 13 konomigami glyphs', () => {
  assert.equal(ALPHABET.length, 13);
  assert.ok(ALPHABET.includes('●'));
  assert.ok(ALPHABET.includes('火'));
  assert.equal(MIN_LEN, 1);
  assert.equal(MAX_LEN, 6);
});

test('normalize keeps glyphs, drops everything else', () => {
  assert.equal(normalize('```json {"code":"〜●"}```'), '〜●');
  assert.equal(normalize('  ● 〜 ┃  '), '●〜┃');
  assert.equal(normalize('abc123'), '');
  assert.equal(normalize(42), '');
  assert.equal(normalize('火x水'), '火水');
});

test('isWellFormed enforces alphabet and length bounds', () => {
  assert.equal(isWellFormed('●'), true);          // min length 1
  assert.equal(isWellFormed('●〜┃♡△◐'), true);     // length 6 = max
  assert.equal(isWellFormed('●〜┃♡△◐◯'), false);   // length 7 > max
  assert.equal(isWellFormed(''), false);          // empty
  assert.equal(isWellFormed('●x'), false);        // non-glyph
  assert.equal(isWellFormed('ab'), false);
  assert.equal(isWellFormed(null), false);
});

test('glyphCount is unicode-safe', () => {
  assert.equal(glyphCount('〜●'), 2);
  assert.equal(glyphCount('火水空'), 3);
  assert.equal(glyphCount(''), 0);
  assert.equal(glyphCount(7), 0);
});

test('codeToToken is the konomigami bloom number of base glyphs', () => {
  assert.equal(codeToToken('●'), 2);       // prime 2
  assert.equal(codeToToken('〜'), 3);       // prime 3
  assert.equal(codeToToken('〜●'), 6);      // 2*3
  assert.equal(codeToToken(''), 1);        // empty fold -> 1
  assert.equal(codeToToken('火'), 1);      // mutation only -> no base fold -> 1
});

test('isAllMutation distinguishes mutation-only codes', () => {
  assert.equal(isAllMutation('火水'), true);
  assert.equal(isAllMutation('●'), false);
  assert.equal(isAllMutation('●火'), false);
  assert.equal(isAllMutation(''), false);
});
