import test from 'node:test';
import assert from 'node:assert/strict';
import { IDENTITY, RX, RY, apply, compose, ROTATIONS, orientationCount, rotation, canonical, sameUpToRotation } from '../src/rotate.mjs';

test('identity leaves faces unchanged', () => {
  const f = ['a', 'b', 'c', 'd', 'e', 'f'];
  assert.deepEqual(apply(f, IDENTITY), f);
});

test('RX cycles U->F->D->B (content), leaves R,L fixed', () => {
  // faces labelled by position name so we can see where content lands
  const f = ['U', 'D', 'F', 'B', 'R', 'L'];
  const g = apply(f, RX); // new[i] = old[RX[i]]
  // new Up slot (0) = old[RX[0]=3] = B ; new Front (2) = old[0] = U
  assert.equal(g[0], 'B');
  assert.equal(g[2], 'U');
  assert.equal(g[4], 'R'); // right fixed
  assert.equal(g[5], 'L'); // left fixed
});

test('RX has order 4 (four quarter-turns = identity)', () => {
  let p = IDENTITY;
  for (let k = 0; k < 4; k++) p = compose(p, RX);
  assert.deepEqual(p, IDENTITY);
});

test('the rotation group has EXACTLY 24 orientations', () => {
  assert.equal(orientationCount(), 24);
  assert.equal(ROTATIONS.length, 24);
});

test('every orientation is a genuine permutation of the 6 faces', () => {
  for (const p of ROTATIONS) {
    assert.deepEqual([...p].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
  }
});

test('the group is closed under composition', () => {
  const keys = new Set(ROTATIONS.map((p) => p.join(',')));
  for (const p of ROTATIONS) {
    for (const q of ROTATIONS) {
      assert.ok(keys.has(compose(p, q).join(',')), 'composition stays in the group');
    }
  }
});

test('rotation(0) is the identity', () => {
  assert.deepEqual(rotation(0), IDENTITY);
});

test('canonical form is rotation-invariant', () => {
  const cube = ['a', 'b', 'c', 'd', 'e', 'f'];
  const turned = apply(cube, RX);
  const turned2 = apply(turned, RY);
  assert.equal(canonical(cube), canonical(turned));
  assert.equal(canonical(cube), canonical(turned2));
  assert.equal(sameUpToRotation(cube, turned2), true);
});

test('different cubes have different canonical forms', () => {
  const a = ['a', 'b', 'c', 'd', 'e', 'f'];
  const b = ['a', 'b', 'c', 'd', 'e', 'x']; // genuinely different face set
  assert.equal(sameUpToRotation(a, b), false);
});
