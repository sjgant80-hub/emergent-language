import test from 'node:test';
import assert from 'node:assert/strict';
import { ROWS, gridDims, encodeGrid, decodeGrid, isComplete, serializeGrid, cellCount, renderGridLine } from '../src/grid.mjs';
import { emptyLexicon, setSign, setLigature } from '../src/lexicon.mjs';

function fullLex() {
  let l = emptyLexicon();
  l = setSign(l, 'shape', 'ring', '●');
  l = setSign(l, 'color', 'gold', '〜');
  l = setSign(l, 'motion', 'rising', '┃');
  l = setSign(l, 'fill', 'solid', '♡');
  return l;
}
const meaning = { shape: 'ring', color: 'gold', motion: 'rising', fill: 'solid' };

test('grid structure is 2 rows mapping the 4 dimensions', () => {
  assert.deepEqual(ROWS, [['shape', 'color'], ['motion', 'fill']]);
  assert.deepEqual(gridDims(), ['shape', 'color', 'motion', 'fill']);
});

test('encode then decode round-trips through the lexicon', () => {
  const lex = fullLex();
  const g = encodeGrid(meaning, lex);
  assert.equal(cellCount(g), 4);           // one cell per dimension
  assert.equal(serializeGrid(g), '●〜\n┃♡');
  const d = decodeGrid(g, lex);
  assert.deepEqual(d, meaning);
  assert.equal(isComplete(d), true);
});

test('an unresolved value yields an empty cell and an incomplete decode', () => {
  let lex = setSign(emptyLexicon(), 'shape', 'ring', '●'); // only shape known
  const g = encodeGrid(meaning, lex);
  assert.equal(g[0][1].glyph, '');          // colour cell empty
  const d = decodeGrid(g, lex);
  assert.equal(d.shape, 'ring');
  assert.equal(d.color, null);
  assert.equal(isComplete(d), false);
});

test('a ligature collapses a row to one cell and still decodes', () => {
  let lex = fullLex();
  lex = setLigature(lex, ['shape', 'color'], ['ring', 'gold'], '◯');
  const g = encodeGrid(meaning, lex);
  assert.equal(g[0].length, 1);             // object row is now one ligature cell
  assert.equal(g[0][0].ligature, true);
  assert.equal(cellCount(g), 3);            // 1 ligature + 2 movement cells -> compression
  const d = decodeGrid(g, lex);
  assert.deepEqual(d, meaning);
});

test('renderGridLine shows cells as bracketed rows with · for empty', () => {
  const lex = setSign(emptyLexicon(), 'shape', 'ring', '●');
  const g = encodeGrid(meaning, lex);
  assert.equal(renderGridLine(g), '[●·][··]');
});
