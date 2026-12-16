import test from 'node:test';
import assert from 'node:assert/strict';
import { utf8Bytes, ratio } from '../src/bytes.mjs';

test('utf8Bytes counts real transport bytes', () => {
  assert.equal(utf8Bytes('a gold ring'), 11);     // ASCII: 1 byte each
  assert.equal(utf8Bytes('〜●'), 6);                // each konomigami glyph = 3 UTF-8 bytes
  assert.equal(utf8Bytes('火'), 3);
  assert.equal(utf8Bytes(''), 0);
  assert.equal(utf8Bytes(null), 0);
});

test('ratio = english/code, guarded against zero code', () => {
  assert.equal(ratio(10, 5), 2);
  assert.equal(ratio(11, 6), 11 / 6);
  assert.equal(ratio(10, 0), 0);   // never Infinity
  assert.equal(ratio(10, -1), 0);
});
