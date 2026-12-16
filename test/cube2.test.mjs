import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLexicon, setSign, setLigature } from '../src/lexicon.mjs';
import { ATTR_SLOT, MARKER_SLOT, MARKER_VAL, ROWS, BLANK, encodeBase, transmitted, decodeBase, withMarkers, turn, complete } from '../src/cube2.mjs';

const DIMS = [
  { name: 'domain', values: ['trust', 'memory'] },
  { name: 'kind', values: ['engine', 'gate'] },
  { name: 'status', values: ['live', 'sealed'] },
  { name: 'layer', values: ['kernel', 'page'] },
];
// a table: each value -> a distinct dot-cell (stored as the string form of a 0..63 int)
function book() {
  let b = emptyLexicon();
  b = setSign(b, 'domain', 'trust', '2'); b = setSign(b, 'domain', 'memory', '3');
  b = setSign(b, 'kind', 'engine', '5'); b = setSign(b, 'kind', 'gate', '7');
  b = setSign(b, 'status', 'live', '11'); b = setSign(b, 'status', 'sealed', '13');
  b = setSign(b, 'layer', 'kernel', '17'); b = setSign(b, 'layer', 'page', '19');
  return b;
}
const M = { domain: 'trust', kind: 'engine', status: 'live', layer: 'kernel' };

test('face layout: four attribute slots + two marker slots', () => {
  assert.deepEqual(ATTR_SLOT, [0, 2, 1, 5]);
  assert.deepEqual(MARKER_SLOT, [3, 4]);
  assert.deepEqual(ROWS, [[0, 1], [2, 3]]);
});

test('encodeBase places four cells; decode round-trips', () => {
  const f = encodeBase(book(), DIMS, M);
  assert.equal(f[0], '2');  // U = domain
  assert.equal(f[2], '5');  // F = kind
  assert.equal(f[1], '11'); // D = status
  assert.equal(f[5], '17'); // L = layer
  assert.equal(transmitted(f).length, 4);
  assert.deepEqual(decodeBase(book(), DIMS, f), M);
  assert.equal(complete(DIMS, decodeBase(book(), DIMS, f)), true);
});

test('BOTH rows nest -> two cells, and still decode', () => {
  let b = book();
  b = setLigature(b, ['domain', 'kind'], ['trust', 'engine'], '42');   // object nesting
  b = setLigature(b, ['status', 'layer'], ['live', 'kernel'], '55');   // movement nesting
  const f = encodeBase(b, DIMS, M);
  assert.equal(transmitted(f).length, 2); // down from 4 -> compression
  assert.equal(f[ATTR_SLOT[0]], '42');
  assert.equal(f[ATTR_SLOT[1]], BLANK);   // folded away
  assert.deepEqual(decodeBase(b, DIMS, f), M);
});

test('withMarkers writes both sentinels', () => {
  const f = withMarkers(encodeBase(book(), DIMS, M));
  assert.equal(f[MARKER_SLOT[0]], MARKER_VAL[0]); // 63
  assert.equal(f[MARKER_SLOT[1]], MARKER_VAL[1]); // 62
});

test('a missing sign gives an incomplete decode', () => {
  let b = emptyLexicon();
  b = setSign(b, 'domain', 'trust', '2'); // only domain known
  const f = encodeBase(b, DIMS, M);
  const d = decodeBase(b, DIMS, f);
  assert.equal(d.domain, 'trust');
  assert.equal(d.kind, null);
  assert.equal(complete(DIMS, d), false);
});

test('turn permutes faces (identity leaves them)', () => {
  const f = withMarkers(encodeBase(book(), DIMS, M));
  assert.deepEqual(turn(f, 0), f); // ROTATIONS[0] = identity
  assert.notDeepEqual(turn(f, 5), f);
});
