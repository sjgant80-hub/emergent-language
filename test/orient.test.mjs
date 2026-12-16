import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLexicon, setSign } from '../src/lexicon.mjs';
import { encodeBase, withMarkers, turn } from '../src/cube2.mjs';
import { recoverByMarker, recoverByDecode, decodeTurned, ceilingOverTurns } from '../src/orient.mjs';
import { ROTATIONS, apply } from '../src/rotate.mjs';

const DIMS = [
  { name: 'domain', values: ['trust', 'memory'] },
  { name: 'kind', values: ['engine', 'gate'] },
  { name: 'status', values: ['live', 'sealed'] },
  { name: 'layer', values: ['kernel', 'page'] },
];
function distinctBook() {
  let b = emptyLexicon();
  b = setSign(b, 'domain', 'trust', '2'); b = setSign(b, 'domain', 'memory', '3');
  b = setSign(b, 'kind', 'engine', '5'); b = setSign(b, 'kind', 'gate', '7');
  b = setSign(b, 'status', 'live', '11'); b = setSign(b, 'status', 'sealed', '13');
  b = setSign(b, 'layer', 'kernel', '17'); b = setSign(b, 'layer', 'page', '19');
  return b;
}
const M = { domain: 'trust', kind: 'engine', status: 'live', layer: 'kernel' };

test('MARKER recovery: every one of the 24 turns decodes back to the true meaning (ceiling 24/24)', () => {
  const marked = withMarkers(encodeBase(distinctBook(), DIMS, M));
  let ok = 0;
  for (let r = 0; r < ROTATIONS.length; r++) {
    const observed = turn(marked, r);
    const got = decodeTurned(observed, distinctBook(), DIMS);
    if (got && DIMS.every((d) => got[d.name] === M[d.name])) ok++;
  }
  assert.equal(ok, 24);
});

test('recoverByMarker restores both sentinels to their home faces', () => {
  const marked = withMarkers(encodeBase(distinctBook(), DIMS, M));
  const observed = turn(marked, 7);
  const rec = recoverByMarker(observed);
  assert.ok(rec);
  assert.equal(rec.canonical[3], '63'); // B
  assert.equal(rec.canonical[4], '62'); // R
  assert.deepEqual(rec.canonical, marked); // the inverse turn restores the original
});

test('ceilingOverTurns with the marker recoverer is the full group', () => {
  const marked = withMarkers(encodeBase(distinctBook(), DIMS, M));
  const c = ceilingOverTurns(marked, (obs) => recoverByMarker(obs));
  assert.equal(c.ok, 24);
  assert.equal(c.total, 24);
});

test('without markers, marker-recovery returns null — the marker is REQUIRED for unambiguous orient', () => {
  const base = encodeBase(distinctBook(), DIMS, M); // no markers
  for (let r = 0; r < ROTATIONS.length; r++) {
    assert.equal(recoverByMarker(apply(base, ROTATIONS[r])), null);
  }
});

test('the no-marker fallback (recoverByDecode) still returns some complete decode', () => {
  const base = encodeBase(distinctBook(), DIMS, M);
  const rec = recoverByDecode(base, distinctBook(), DIMS); // identity turn, distinct cells
  assert.ok(rec);
  assert.deepEqual(rec.meaning, M); // with DISTINCT cells the identity reads correctly;
  // the round-1 run measured the ambiguous case at a 0.69 ceiling — the marker lifts it to 1.0.
});
