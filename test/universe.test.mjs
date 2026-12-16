import test from 'node:test';
import assert from 'node:assert/strict';
import { DIMENSIONS, english, buildUniverse, meaningDistance } from '../src/universe.mjs';

test('four dimensions with their value sets', () => {
  assert.equal(DIMENSIONS.length, 4);
  assert.deepEqual(DIMENSIONS.map((d) => d.name), ['shape', 'color', 'motion', 'fill']);
  assert.deepEqual(DIMENSIONS[0].values, ['ring', 'star', 'wave', 'leaf']);
  assert.equal(DIMENSIONS[3].values.length, 2);
});

test('universe = 12 shown then 4 held-out, stable ids 0..15', () => {
  const u = buildUniverse();
  assert.equal(u.shown.length, 12);
  assert.equal(u.heldOut.length, 4);
  assert.equal(u.all.length, 16);
  u.all.forEach((m, i) => assert.equal(m.id, i));
  assert.equal(u.heldOut[0].id, 12);         // SHOWN.length + 0
  assert.equal(u.heldOut[3].id, 15);
  assert.equal(u.shown.every((m) => m.heldOut === false), true);
  assert.equal(u.heldOut.every((m) => m.heldOut === true), true);
});

test('held-out values all appear in the shown set (composable)', () => {
  const u = buildUniverse();
  for (const dim of DIMENSIONS) {
    const shownVals = new Set(u.shown.map((m) => m[dim.name]));
    for (const h of u.heldOut) assert.ok(shownVals.has(h[dim.name]), `${dim.name}=${h[dim.name]} must be in shown`);
  }
});

test('every value of every dimension appears at least 3x in shown (enough evidence)', () => {
  const u = buildUniverse();
  for (const dim of DIMENSIONS) {
    for (const v of dim.values) {
      const count = u.shown.filter((m) => m[dim.name] === v).length;
      assert.ok(count >= 3, `${dim.name}=${v} appears ${count}x`);
    }
  }
});

test('english is "a <fill> <motion> <color> <shape>"', () => {
  assert.equal(english({ shape: 'ring', color: 'gold', motion: 'still', fill: 'hollow' }), 'a hollow still gold ring');
  assert.equal(buildUniverse().shown[0].english, 'a hollow still gold ring');
});

test('meaningDistance is exact Hamming over 4 dims (0..4)', () => {
  const base = { shape: 'ring', color: 'gold', motion: 'still', fill: 'hollow' };
  assert.equal(meaningDistance(base, { ...base }), 0);
  assert.equal(meaningDistance(base, { ...base, color: 'blue' }), 1);
  assert.equal(meaningDistance(base, { ...base, color: 'blue', fill: 'solid' }), 2);
  assert.equal(meaningDistance(base, { shape: 'star', color: 'blue', motion: 'rising', fill: 'solid' }), 4);
});
