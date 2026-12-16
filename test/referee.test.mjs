import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGuess, roundMetrics, growthDelta, meetsGrowth, privacyEdge, editDistance, pearson, topographic } from '../src/referee.mjs';

test('scoreGuess is exact integer match', () => {
  assert.equal(scoreGuess(3, 3), true);
  assert.equal(scoreGuess(3, 4), false);
  assert.equal(scoreGuess('3', 3), false); // non-integer
  assert.equal(scoreGuess(null, 3), false);
});

test('roundMetrics: accuracy, shown/held split, byte means and ratio', () => {
  const rows = [
    { code: '〜', guessId: 0, truthId: 0, englishBytes: 10, codeBytes: 3, heldOut: false },
    { code: '●',  guessId: 9, truthId: 1, englishBytes: 12, codeBytes: 3, heldOut: false },
    { code: '┃',  guessId: 2, truthId: 2, englishBytes: 14, codeBytes: 3, heldOut: true },
  ];
  const m = roundMetrics(rows);
  assert.equal(m.total, 3);
  assert.equal(m.accuracy, 2 / 3);
  assert.equal(m.shownAccuracy, 1 / 2);
  assert.equal(m.heldOutAccuracy, 1);
  assert.equal(m.heldTotal, 1);
  assert.equal(m.meanEnglishBytes, 12);
  assert.equal(m.meanCodeBytes, 3);
  assert.equal(m.ratio, (10 + 12 + 14) / (3 + 3 + 3)); // 36/9 = 4
});

test('roundMetrics guards empty input', () => {
  const m = roundMetrics([]);
  assert.equal(m.accuracy, 0);
  assert.equal(m.ratio, 0);
  assert.equal(m.heldOutAccuracy, 0);
});

test('growth delta and threshold (boundary inclusive)', () => {
  assert.equal(growthDelta(2, 3.5), 1.5);
  assert.equal(meetsGrowth(2, 2.5, 0.5), true);   // exactly margin
  assert.equal(meetsGrowth(2, 2.4, 0.5), false);
  assert.equal(meetsGrowth(3, 2, 0.5), false);    // shrank
});

test('privacyEdge is B minus outsider', () => {
  assert.ok(Math.abs(privacyEdge(0.9, 0.3) - 0.6) < 1e-9);
  assert.equal(privacyEdge(0.5, 0.5), 0);
  assert.ok(privacyEdge(0.4, 0.7) < 0); // negative edge possible when outsider beats B
});

test('editDistance over unicode glyphs', () => {
  assert.equal(editDistance('〜●', '〜●'), 0);
  assert.equal(editDistance('〜●', '〜'), 1);     // deletion
  assert.equal(editDistance('〜●', '┃●'), 1);     // substitution
  assert.equal(editDistance('', '●◯'), 2);
  assert.equal(editDistance('●◯', ''), 2);
});

test('pearson: perfect, negative, and zero-variance', () => {
  assert.ok(Math.abs(pearson([1, 2, 3], [2, 4, 6]) - 1) < 1e-9);
  assert.ok(Math.abs(pearson([1, 2, 3], [6, 4, 2]) + 1) < 1e-9);
  assert.equal(pearson([1, 1, 1], [1, 2, 3]), 0); // zero variance in x
  assert.equal(pearson([1], [1]), 0);             // n<2
  assert.ok(Math.abs(pearson([1, 2], [3, 9]) - 1) < 1e-9); // n==2 must still correlate (not 0)
  assert.equal(pearson([1, 2, 3], [1, 2]), 0);    // length mismatch -> 0
});

test('topographic is positive when similar meanings get similar codes', () => {
  // meanings that differ more also get codes that differ more -> positive correlation
  const pairs = [
    { meaning: { shape: 'ring', color: 'gold', motion: 'still', fill: 'hollow' }, code: '●' },
    { meaning: { shape: 'ring', color: 'blue', motion: 'still', fill: 'hollow' }, code: '●〜' },   // 1 away, 1 glyph
    { meaning: { shape: 'star', color: 'green', motion: 'rising', fill: 'solid' }, code: '◯◐♡〜' }, // 4 away, far code
  ];
  assert.ok(topographic(pairs) > 0);
  // a single self-pair (what the i===j mutant would leave) has zero variance -> 0, so >0 proves pairs were built
});
