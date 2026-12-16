import test from 'node:test';
import assert from 'node:assert/strict';
import { SLOT_DIM, facesFromMeaning, readFaces, complete, rotatedFaces, recoverFromRotated, visibleFaces } from '../src/cube.mjs';
import { emptyLexicon, setSign } from '../src/lexicon.mjs';

function lex() {
  let l = emptyLexicon();
  l = setSign(l, 'shape', 'ring', '●');
  l = setSign(l, 'color', 'gold', '〜');
  l = setSign(l, 'motion', 'rising', '┃');
  l = setSign(l, 'fill', 'solid', '♡');
  return l;
}
const meaning = { shape: 'ring', color: 'gold', motion: 'rising', fill: 'solid' };

test('slot layout maps four dimensions onto six faces', () => {
  assert.deepEqual(SLOT_DIM, ['shape', 'fill', 'color', null, 'motion', null]);
});

test('facesFromMeaning places signs on the right faces, · elsewhere', () => {
  const f = facesFromMeaning(meaning, lex());
  assert.equal(f[0], '●'); // U = shape
  assert.equal(f[1], '♡'); // D = fill
  assert.equal(f[2], '〜'); // F = color
  assert.equal(f[3], '·'); // B unused
  assert.equal(f[4], '┃'); // R = motion
  assert.equal(f[5], '·'); // L unused
});

test('readFaces inverts facesFromMeaning', () => {
  const f = facesFromMeaning(meaning, lex());
  const d = readFaces(f, lex());
  assert.equal(d.shape, 'ring');
  assert.equal(d.color, 'gold');
  assert.equal(d.motion, 'rising');
  assert.equal(d.fill, 'solid');
  assert.equal(complete(d), true);
});

test('an unknown sign yields an incomplete read', () => {
  let l = setSign(emptyLexicon(), 'shape', 'ring', '●'); // only shape known
  const f = facesFromMeaning(meaning, l);
  const d = readFaces(f, l);
  assert.equal(d.shape, 'ring');
  assert.equal(d.color, null);
  assert.equal(complete(d), false);
});

test('a rotated cube no longer reads directly, but the ceiling decoder recovers it', () => {
  const l = lex();
  const faces = facesFromMeaning(meaning, l);
  const turned = rotatedFaces(faces, 5); // some non-identity orientation
  // after turning, a naive read is (almost always) incomplete or wrong...
  const rec = recoverFromRotated(turned, l);
  assert.ok(rec, 'ceiling decoder finds an orientation that reads cleanly');
  assert.deepEqual(rec.meaning, { shape: 'ring', color: 'gold', motion: 'rising', fill: 'solid' });
});

test('recoverFromRotated returns null when no orientation reads cleanly', () => {
  const l = lex();
  const garbage = ['x', 'x', 'x', 'x', 'x', 'x'];
  assert.equal(recoverFromRotated(garbage, l), null);
});

test('visibleFaces exposes the three isometric faces', () => {
  const f = facesFromMeaning(meaning, lex());
  assert.deepEqual(visibleFaces(f), { U: '●', F: '〜', R: '┃' });
});
