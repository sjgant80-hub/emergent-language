import test from 'node:test';
import assert from 'node:assert/strict';
import { RINGS, dotBits, dotRows, growTongue, encodeCube, decodeCube, transmittedCount, bitRatio, exportJS, exportPy, NEST_CAP, codebookText, cubeReadPrompt, exportTrainset, exportRecipe } from '../page/tongue.mjs';

const D4 = [
  { name: 'domain', values: ['trust', 'memory', 'finance'] },
  { name: 'kind', values: ['engine', 'gate'] },
  { name: 'status', values: ['live', 'sealed'] },
  { name: 'layer', values: ['kernel', 'page'] },
];
const meanings4 = [
  { domain: 'trust', kind: 'engine', status: 'live', layer: 'kernel' },
  { domain: 'trust', kind: 'engine', status: 'live', layer: 'kernel' }, // repeat -> common pair to nest
  { domain: 'memory', kind: 'gate', status: 'sealed', layer: 'page' },
];

test('six rings; dotBits/dotRows exact, R0 high', () => {
  assert.deepEqual(RINGS, ['◊', 'β', 'ƒ', 'κ', 'Ω', 'ψ']);
  assert.deepEqual(dotBits(32), [1, 0, 0, 0, 0, 0]);
  assert.deepEqual(dotBits(1), [0, 0, 0, 0, 0, 1]);
  assert.deepEqual(dotBits(63), [1, 1, 1, 1, 1, 1]);
  assert.equal(dotBits(0).length, 6);
  assert.deepEqual(dotRows(63), [[1, 1], [1, 1], [1, 1]]);
  assert.deepEqual(dotRows(32), [[1, 0], [0, 0], [0, 0]]);
});

test('growTongue assigns sequential 1..61 cells (markers 62/63 never used) — exact', () => {
  const t = growTongue(D4, meanings4);
  // D4: domain(3) kind(2) status(2) layer(2) -> cells 1..9 in order
  assert.equal(t.signs.domain.trust, 1);
  assert.equal(t.signs.domain.finance, 3);
  assert.equal(t.signs.kind.engine, 4);
  assert.equal(t.signs.layer.page, 9);
  for (const d of D4) for (const c of Object.values(t.signs[d.name])) { assert.ok(c >= 1 && c <= 61); }
});

test('growTongue nests the first distinct pair of BOTH rows (deterministic) — exact', () => {
  const t = growTongue(D4, meanings4);
  // object pairs seen in order: (trust,engine) then (memory,gate); movement: (live,kernel),(sealed,page)
  const keys = Object.keys(t.nests);
  assert.equal(keys.length, 4);
  assert.ok(t.nests['trust\u0001engine']);   // first object pair
  assert.ok(t.nests['memory\u0001gate']);
  assert.ok(t.nests['live\u0001kernel']);     // first movement pair
  // nest cells run sequentially 10,11,12,13 after the 9 signs (pins cell+1; kills cell-1)
  assert.equal(t.nests['trust\u0001engine'].cell, 10);
  assert.equal(t.nests['memory\u0001gate'].cell, 11);
  assert.equal(t.nests['live\u0001kernel'].cell, 12);
  assert.equal(t.nests['sealed\u0001page'].cell, 13);
});

test('nesting is capped at NEST_CAP per row', () => {
  const many = [{ name: 'a', values: ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'] }, { name: 'b', values: ['b0', 'b1'] }];
  const ms = [];
  for (let i = 0; i < 10; i++) ms.push({ a: 'a' + i, b: 'b0' }); // 10 distinct object pairs
  const t = growTongue(many, ms);
  assert.equal(Object.keys(t.nests).length, NEST_CAP); // capped at 8, not 10
});

test('encode/decode round-trips (4 dims)', () => {
  const t = growTongue(D4, meanings4);
  for (const m of meanings4) assert.deepEqual(decodeCube(t, D4, encodeCube(t, D4, m)), m);
});

test('a nested row transmits fewer cells than a flat one', () => {
  const t = growTongue(D4, meanings4);
  const nestedPair = encodeCube(t, D4, meanings4[0]); // (trust,engine) and (live,kernel) are commonest -> nested
  assert.ok(transmittedCount(nestedPair) <= 2);
});

test('2-dim and 3-dim vocabularies work (guards exercised)', () => {
  const D2 = [{ name: 'a', values: ['x', 'y'] }, { name: 'b', values: ['p', 'q'] }];
  const t2 = growTongue(D2, [{ a: 'x', b: 'p' }]);
  assert.deepEqual(decodeCube(t2, D2, encodeCube(t2, D2, { a: 'x', b: 'p' })), { a: 'x', b: 'p' });
  const D3 = [{ name: 'a', values: ['x', 'y'] }, { name: 'b', values: ['p', 'q'] }, { name: 'c', values: ['m', 'n'] }];
  const t3 = growTongue(D3, [{ a: 'x', b: 'p', c: 'm' }]);
  assert.deepEqual(decodeCube(t3, D3, encodeCube(t3, D3, { a: 'x', b: 'p', c: 'm' })), { a: 'x', b: 'p', c: 'm' });
});

test('bitRatio is > 1 (cube smaller than English), and 0 on empty input', () => {
  const t = growTongue(D4, meanings4);
  assert.ok(bitRatio(D4, meanings4, t) > 1);
  assert.equal(bitRatio(D4, [], t), 0); // no meanings -> 0 (kills cube>0 -> >= guard)
});

test('encoding a never-nested pair falls back to individual signs and round-trips', () => {
  const t = growTongue(D4, meanings4);
  const novel = { domain: 'finance', kind: 'gate', status: 'live', layer: 'kernel' }; // (finance,gate) never nested
  const cells = encodeCube(t, D4, novel);
  assert.deepEqual(decodeCube(t, D4, cells), novel);
});

test('codebookText and cubeReadPrompt build the training format', () => {
  const t = growTongue(D4, meanings4);
  const cb = codebookText(t, D4);
  assert.ok(cb.includes('domain:') && cb.includes('=trust'));
  const p = cubeReadPrompt(t, D4, meanings4[2]);
  assert.ok(p.includes('Reply ONLY JSON') && p.includes('Codebook:') && p.includes('domain in ['));
});

test('cubeReadPrompt on a 2-dim vocab never leaks "undefined" (guard exercised)', () => {
  const D2 = [{ name: 'a', values: ['x', 'y'] }, { name: 'b', values: ['p', 'q'] }];
  const t2 = growTongue(D2, []); // no meanings -> no nesting -> flat cube, so faces read "a=.. b=.."
  const p = cubeReadPrompt(t2, D2, { a: 'x', b: 'p' });
  assert.ok(!p.includes('undefined')); // the movement row (dims 2,3) is absent and must not leak
  assert.ok(p.includes('a=') && p.includes('b='));
  // 3-dim: the movement row has only dim2 (bi=3 is absent) — the bi<dims.length guard must not leak dim3
  const D3 = [{ name: 'a', values: ['x', 'y'] }, { name: 'b', values: ['p', 'q'] }, { name: 'c', values: ['m', 'n'] }];
  const t3 = growTongue(D3, []);
  const p3 = cubeReadPrompt(t3, D3, { a: 'x', b: 'p', c: 'm' });
  assert.ok(!p3.includes('undefined'));
  assert.ok(p3.includes('c='));
});

test('exportTrainset makes one chat pair per meaning; exportRecipe is valid', () => {
  const t = growTongue(D4, meanings4);
  const all = [{ domain: 'trust', kind: 'engine', status: 'live', layer: 'kernel' }, { domain: 'memory', kind: 'gate', status: 'sealed', layer: 'page' }];
  const jsonl = exportTrainset(t, D4, all).trim().split('\n');
  assert.equal(jsonl.length, all.length);
  const ex = JSON.parse(jsonl[0]);
  assert.equal(ex.messages.length, 2);
  assert.equal(ex.messages[0].role, 'user');
  assert.equal(ex.messages[1].role, 'assistant');
  assert.deepEqual(JSON.parse(ex.messages[1].content), all[0]);
  const r = JSON.parse(exportRecipe(D4));
  assert.equal(r.base_model, 'Qwen/Qwen2.5-3B-Instruct');
  assert.equal(r.r, 16);
  assert.deepEqual(r.dims, ['domain', 'kind', 'status', 'layer']);
});

test('exports carry the table and encode/decode', () => {
  const t = growTongue(D4, meanings4);
  const js = exportJS(t, D4);
  assert.ok(js.includes('export function encode') && js.includes('export function decode'));
  assert.ok(js.includes('"signs"') || js.includes('signs'));
  const py = exportPy(t, D4);
  assert.ok(py.includes('def encode') && py.includes('def decode'));
});
