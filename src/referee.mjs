// referee.mjs — deterministic scoring. The referee never decodes and never hints; it only
// compares B's guess to ground truth (exact tuple) and computes the sealed bar measures.
// Pure. No I/O. No model. This is the kernel the gate must prove.
import { meaningDistance } from './universe.mjs';

/** Exact-match score for one decode. */
export function scoreGuess(guessId, truthId) {
  return Number.isInteger(guessId) && guessId === truthId;
}

function mean(xs) {
  if (xs.length === 0) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

/** Metrics for one round. rows: [{code, guessId, truthId, englishBytes, codeBytes, heldOut}] */
export function roundMetrics(rows) {
  const total = rows.length;
  let correct = 0, heldTotal = 0, heldCorrect = 0, shownTotal = 0, shownCorrect = 0;
  let sumEnglish = 0, sumCode = 0;
  for (const r of rows) {
    const ok = scoreGuess(r.guessId, r.truthId);
    if (ok) correct++;
    if (r.heldOut) { heldTotal++; if (ok) heldCorrect++; }
    else { shownTotal++; if (ok) shownCorrect++; }
    sumEnglish += r.englishBytes;
    sumCode += r.codeBytes;
  }
  return {
    total,
    accuracy: total ? correct / total : 0,
    shownAccuracy: shownTotal ? shownCorrect / shownTotal : 0,
    heldOutAccuracy: heldTotal ? heldCorrect / heldTotal : 0,
    heldTotal,
    meanEnglishBytes: mean(rows.map((r) => r.englishBytes)),
    meanCodeBytes: mean(rows.map((r) => r.codeBytes)),
    // headline compression = ratio of the aggregates (robust to a single tiny code)
    ratio: sumCode > 0 ? sumEnglish / sumCode : 0,
  };
}

/** Growth of compression across the run: later ratio minus earlier ratio. */
export function growthDelta(firstRatio, lastRatio) {
  return lastRatio - firstRatio;
}

/** Does compression grow by at least `margin`? */
export function meetsGrowth(firstRatio, lastRatio, margin) {
  return (lastRatio - firstRatio) >= margin;
}

/** The pair's private edge: B (with the shared book) minus an outsider (without it). */
export function privacyEdge(bAccuracy, outsiderAccuracy) {
  return bAccuracy - outsiderAccuracy;
}

/** Levenshtein edit distance over unicode glyphs (not UTF-16 units). */
export function editDistance(a, b) {
  const x = Array.from(typeof a === 'string' ? a : '');
  const y = Array.from(typeof b === 'string' ? b : '');
  const n = x.length, m = y.length;
  if (n === 0) return m;
  if (m === 0) return n;
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let cur = prev.slice(); // same length; fully overwritten each row (no size literal to mutate)
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    for (let j = 1; j <= m; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev; prev = cur; cur = tmp;
  }
  return prev[m];
}

/** Pearson correlation; returns 0 when either series has zero variance. */
export function pearson(xs, ys) {
  const n = xs.length;
  if (n < 2) return 0;
  if (ys.length !== n) return 0;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    const ax = xs[i] - mx, ay = ys[i] - my;
    num += ax * ay; dx += ax * ax; dy += ay * ay;
  }
  if (dx === 0 || dy === 0) return 0;
  return num / Math.sqrt(dx * dy);
}

/** Topographic similarity: correlation between meaning distance and code (edit) distance over
 *  all pairs. High (toward 1) means similar meanings got similar codes — a compositional tongue.
 *  pairs: [{meaning, code}]. */
export function topographic(pairs) {
  const md = [], cd = [];
  const idx = pairs.map((_, i) => i);
  // all ordered pairs i!==j (distances are symmetric, so this doubles each pair and leaves the
  // correlation unchanged — but it removes the triangular-loop equivalent-mutant surface).
  for (const i of idx) {
    for (const j of idx) {
      if (i === j) continue;
      md.push(meaningDistance(pairs[i].meaning, pairs[j].meaning));
      cd.push(editDistance(pairs[i].code, pairs[j].code));
    }
  }
  return pearson(md, cd);
}
