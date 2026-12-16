import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalize, sha256, hashClaim, buildSeal, verifySeal, judge } from '../src/claims.mjs';

test('canonicalize sorts object keys and preserves arrays', () => {
  assert.equal(canonicalize({ b: 1, a: 2 }), '{"a":2,"b":1}');
  assert.equal(canonicalize([3, 1, 2]), '[3,1,2]');
  assert.equal(canonicalize({ a: [1, { y: 2, x: 1 }] }), '{"a":[1,{"x":1,"y":2}]}');
  assert.equal(canonicalize('hi'), '"hi"');
});

test('sha256 is stable and sensitive', () => {
  assert.equal(sha256('abc'), sha256('abc'));
  assert.notEqual(sha256('abc'), sha256('abd'));
  assert.equal(sha256('abc').length, 64);
});

test('hashClaim pins bar/direction, ignores any result fields', () => {
  const c = { id: 'e1', measure: 'accuracy', direction: 'higher', bar: 0.7 };
  const h = hashClaim(c);
  assert.equal(hashClaim({ ...c, observed: 0.9, note: 'x' }), h); // results ignored
  assert.notEqual(hashClaim({ ...c, bar: 0.8 }), h);              // bar matters
  assert.notEqual(hashClaim({ ...c, direction: 'lower' }), h);
});

test('buildSeal + verifySeal round-trips and catches tampering', () => {
  const claims = [
    { id: 'e1', measure: 'accuracy', direction: 'higher', bar: 0.7 },
    { id: 'e2', measure: 'ratio', direction: 'higher', bar: 3.0 },
  ];
  const seal = buildSeal(claims, '2026-12-15T00:00:00Z');
  assert.equal(verifySeal(seal), true);
  // tamper a bar after sealing -> hash no longer matches
  const tampered = JSON.parse(JSON.stringify(seal));
  tampered.claims[0].bar = 0.1;
  assert.equal(verifySeal(tampered), false);
  // tamper the digest
  const tampered2 = JSON.parse(JSON.stringify(seal));
  tampered2.digest = 'deadbeef';
  assert.equal(verifySeal(tampered2), false);
  assert.equal(verifySeal(null), false);
  assert.equal(verifySeal({ claims: 'no' }), false);
});

test('judge honours direction and is boundary-inclusive', () => {
  const higher = { id: 'e1', measure: 'accuracy', direction: 'higher', bar: 0.7 };
  assert.equal(judge(higher, 0.7).pass, true);  // equal passes
  assert.equal(judge(higher, 0.69).pass, false);
  assert.equal(judge(higher, 0.9).pass, true);
  const lower = { id: 'x', measure: 'bytes', direction: 'lower', bar: 10 };
  assert.equal(judge(lower, 10).pass, true);
  assert.equal(judge(lower, 11).pass, false);
  assert.equal(judge(lower, 5).pass, true);
});
