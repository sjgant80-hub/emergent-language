import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVocab, spaceSize, meaningAt, english, selectMeanings, meaningDistance, gcd, coprimeStep } from '../src/vocab.mjs';

const DIMS = [
  { name: 'domain', values: ['trust', 'memory', 'finance', 'geometry'] },
  { name: 'kind', values: ['engine', 'gate', 'organ'] },
  { name: 'status', values: ['live', 'sealed', 'red'] },
  { name: 'layer', values: ['kernel', 'page'] },
];

test('normalizeVocab accepts good vocab, dedups and drops empty values', () => {
  const r = normalizeVocab([{ name: 'a', values: ['x', 'y', 'x'] }, { name: 'b', values: ['p', 'q'] }]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.dims[0].values, ['x', 'y']);
  // empty / whitespace values are filtered out (kills the length>0 -> >=0 mutant)
  const e = normalizeVocab([{ name: 'a', values: ['x', '', '  ', 'y'] }, { name: 'b', values: ['p', 'q'] }]);
  assert.deepEqual(e.dims[0].values, ['x', 'y']);
});

test('gcd and coprimeStep are exact', () => {
  assert.equal(gcd(10, 72), 2);
  assert.equal(gcd(11, 72), 1);
  assert.equal(gcd(48, 36), 12);
  assert.equal(coprimeStep(72, 2026), 11); // 2026%72=10, gcd(10,72)=2 -> step up to 11 (coprime)
  assert.equal(gcd(coprimeStep(72, 2026), 72), 1);
});

test('normalizeVocab rejects bad shapes (fuzz-safe, never throws)', () => {
  assert.equal(normalizeVocab([]).ok, false);
  assert.equal(normalizeVocab([{ name: 'a', values: ['x', 'y'] }]).ok, false); // <2 dims
  assert.equal(normalizeVocab([{ name: '', values: ['x', 'y'] }, { name: 'b', values: ['p', 'q'] }]).ok, false);
  assert.equal(normalizeVocab([{ name: 'a', values: ['x'] }, { name: 'b', values: ['p', 'q'] }]).ok, false); // <2 values
  assert.equal(normalizeVocab([{ name: 'a', values: ['x', 'y'] }, { name: 'a', values: ['p', 'q'] }]).ok, false); // dup
  assert.equal(normalizeVocab('nope').ok, false);
  assert.equal(normalizeVocab(null).ok, false);
});

test('spaceSize is the product of value counts', () => {
  assert.equal(spaceSize(DIMS), 4 * 3 * 3 * 2);
  assert.equal(spaceSize(DIMS), 72);
});

test('meaningAt is mixed-radix over dimension order', () => {
  assert.deepEqual(meaningAt(DIMS, 0), { domain: 'trust', kind: 'engine', status: 'live', layer: 'kernel' });
  // index 1 increments the last (fastest) dimension
  assert.equal(meaningAt(DIMS, 1).layer, 'page');
  assert.equal(meaningAt(DIMS, 2).status, 'sealed');
});

test('english joins values in dimension order', () => {
  assert.equal(english(DIMS, meaningAt(DIMS, 0)), 'trust engine live kernel');
});

test('selectMeanings is deterministic, sized, coprime-walked, and held-out is composable', () => {
  const a = selectMeanings(DIMS, 40, 8, 2026);
  const b = selectMeanings(DIMS, 40, 8, 2026);
  assert.deepEqual(a.shown.map((m) => m.id), b.shown.map((m) => m.id)); // deterministic
  assert.equal(a.shown.length, 40);
  assert.equal(a.heldOut.length, 8);
  assert.equal(a.all.length, 48);
  a.shown.forEach((m, i) => assert.equal(m.id, i));
  assert.equal(a.heldOut[0].id, 40);
  // exact first picks pin the walk (start=10, step=11): index 10 then 21 (kills walk arithmetic mutants)
  assert.deepEqual({ ...a.shown[0], id: undefined, heldOut: undefined, english: undefined },
    { domain: 'trust', kind: 'gate', status: 'red', layer: 'kernel', id: undefined, heldOut: undefined, english: undefined });
  assert.equal(a.shown[1].domain, 'memory');
  assert.equal(a.shown[1].status, 'sealed');
  assert.equal(a.shown.every((m) => m.heldOut === false), true);
  assert.equal(a.heldOut.every((m) => m.heldOut === true), true);
  // every held-out value appears in the shown set
  for (const dim of DIMS) {
    const shownVals = new Set(a.shown.map((m) => m[dim.name]));
    for (const h of a.heldOut) assert.ok(shownVals.has(h[dim.name]));
  }
});

test('meaningDistance is exact Hamming', () => {
  const m = meaningAt(DIMS, 0);
  assert.equal(meaningDistance(DIMS, m, { ...m }), 0);
  assert.equal(meaningDistance(DIMS, m, { ...m, kind: 'gate' }), 1);
  assert.equal(meaningDistance(DIMS, m, { ...m, kind: 'gate', layer: 'page' }), 2);
});
