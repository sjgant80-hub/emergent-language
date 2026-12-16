import test from 'node:test';
import assert from 'node:assert/strict';
import { RING_NAMES, RING_VALUES, CELL_VALUES, cellValue, bits, dotRows, popcount, activeRings, renderText } from '../src/dotcell.mjs';

test('six rings with Thomas\'s names and place values', () => {
  assert.deepEqual(RING_NAMES, ['◊', 'β', 'ƒ', 'κ', 'Ω', 'ψ']);
  assert.deepEqual(RING_VALUES, [32, 16, 8, 4, 2, 1]);
});

test('alphabet maps to spine-cell values (base glyphs = spine primes)', () => {
  assert.equal(CELL_VALUES.length, 13);
  assert.equal(cellValue('●'), 2);   // KON = prime 2
  assert.equal(cellValue('〜'), 3);   // OTO = 3
  assert.equal(cellValue('◯'), 17);  // MA = 17
  assert.equal(cellValue('火'), 19);  // first mutation extends the spine
  assert.equal(cellValue('x'), -1);  // not in alphabet
});

test('bits decompose with R0 as the high bit', () => {
  assert.deepEqual(bits(32), [1, 0, 0, 0, 0, 0]); // ◊ only
  assert.deepEqual(bits(1), [0, 0, 0, 0, 0, 1]);  // ψ only
  assert.deepEqual(bits(17), [0, 1, 0, 0, 0, 1]); // β + ψ  (spec: 17 = bloom+verify)
  assert.deepEqual(bits(0), [0, 0, 0, 0, 0, 0]);  // silence
  assert.deepEqual(bits(63), [1, 1, 1, 1, 1, 1]); // all rings
});

test('dotRows lays bits into a 2x3 grid', () => {
  assert.deepEqual(dotRows(63), [[true, true], [true, true], [true, true]]);
  assert.deepEqual(dotRows(32), [[true, false], [false, false], [false, false]]);
  assert.deepEqual(dotRows(1), [[false, false], [false, false], [false, true]]);
});

test('popcount counts lit rings', () => {
  assert.equal(popcount(63), 6);
  assert.equal(popcount(0), 0);
  assert.equal(popcount(17), 2); // β + ψ
  assert.equal(popcount(7), 3);  // κ + Ω + ψ
});

test('activeRings names the lit rings (spec: 17 = bloom+verify)', () => {
  assert.deepEqual(activeRings(17), ['β', 'ψ']);
  assert.deepEqual(activeRings(32), ['◊']);
  assert.deepEqual(activeRings(0), []);
});

test('renderText draws ● / ○ in a 2x3 grid', () => {
  assert.equal(renderText(63), '●●/●●/●●');
  assert.equal(renderText(0), '○○/○○/○○');
  assert.equal(renderText(1), '○○/○○/○●'); // ψ lit, bottom-right
});
