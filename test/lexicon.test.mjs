import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLexicon, setSign, glyphFor, valueFor, signIsDistinct, setLigature, ligatureGlyph, ligatureValues, serializeForB, confirm, signCount } from '../src/lexicon.mjs';

test('empty lexicon', () => {
  const l = emptyLexicon();
  assert.equal(signCount(l), 0);
  assert.equal(glyphFor(l, 'shape', 'ring'), null);
  assert.equal(valueFor(l, 'shape', '●'), null);
});

test('setSign assigns, is immutable, round-trips', () => {
  const l0 = emptyLexicon();
  const l1 = setSign(l0, 'shape', 'ring', '●');
  assert.equal(glyphFor(l1, 'shape', 'ring'), '●');
  assert.equal(valueFor(l1, 'shape', '●'), 'ring');
  assert.equal(signCount(l1), 1);
  assert.equal(signCount(l0), 0); // original untouched
});

test('two values in the SAME dimension coexist (setSign preserves prior signs)', () => {
  let l = setSign(emptyLexicon(), 'shape', 'ring', '●');
  l = setSign(l, 'shape', 'star', '〜');
  assert.equal(glyphFor(l, 'shape', 'ring'), '●');  // first sign not clobbered by the second
  assert.equal(glyphFor(l, 'shape', 'star'), '〜');
  assert.equal(signCount(l), 2);
});

test('signIsDistinct is true when the dimension has no signs yet', () => {
  assert.equal(signIsDistinct(emptyLexicon(), 'shape', 'ring', '●'), true);
});

test('same glyph may mean different things in different dimensions (position disambiguates)', () => {
  let l = setSign(emptyLexicon(), 'shape', 'ring', '●');
  l = setSign(l, 'color', 'gold', '●'); // legal: different dimension
  assert.equal(valueFor(l, 'shape', '●'), 'ring');
  assert.equal(valueFor(l, 'color', '●'), 'gold');
});

test('signIsDistinct blocks a duplicate glyph WITHIN a dimension', () => {
  let l = setSign(emptyLexicon(), 'shape', 'ring', '●');
  assert.equal(signIsDistinct(l, 'shape', 'star', '●'), false); // ● taken by ring
  assert.equal(signIsDistinct(l, 'shape', 'star', '〜'), true);
  assert.equal(signIsDistinct(l, 'shape', 'ring', '●'), true);  // same value re-assert is fine
});

test('valueFor ignores empty/undefined glyph', () => {
  const l = setSign(emptyLexicon(), 'shape', 'ring', '●');
  assert.equal(valueFor(l, 'shape', ''), null);
  assert.equal(valueFor(l, 'shape', undefined), null);
});

test('ligatures merge a row and round-trip', () => {
  const l = setLigature(emptyLexicon(), ['shape', 'color'], ['ring', 'gold'], '♡');
  assert.equal(ligatureGlyph(l, ['shape', 'color'], ['ring', 'gold']), '♡');
  assert.equal(ligatureGlyph(l, ['shape', 'color'], ['ring', 'blue']), null);
  assert.deepEqual(ligatureValues(l, '♡'), { shape: 'ring', color: 'gold' });
  assert.equal(ligatureValues(l, '◯'), null);
});

test('serializeForB lists per-dimension signs and ligatures', () => {
  let l = setSign(emptyLexicon(), 'shape', 'ring', '●');
  l = setSign(l, 'color', 'gold', '〜');
  l = setLigature(l, ['shape', 'color'], ['ring', 'gold'], '♡');
  const dims = [{ name: 'shape', values: ['ring', 'star'] }, { name: 'color', values: ['gold', 'blue'] }];
  const s = serializeForB(l, dims);
  assert.ok(s.includes('shape: ●=ring'));
  assert.ok(s.includes('color: 〜=gold'));
  assert.ok(s.includes('ligatures: ♡=shape:ring+color:gold'));
});

test('confirm increments a sign tally', () => {
  let l = setSign(emptyLexicon(), 'shape', 'ring', '●');
  l = confirm(l, 'shape', 'ring');
  l = confirm(l, 'shape', 'ring');
  assert.equal(l.confirmations['shape=ring'], 2);
});
