// vocab.mjs — a general meaning space (round 2). A business brings its own vocabulary: a list of
// DIMENSIONS, each with VALUES. Meanings are attribute-tuples over that space; ground truth is the
// exact tuple. This drives both the product (any customer vocabulary, from paste/CSV/JSON) and the
// proof run (the estate's own vocabulary as the example customer). Pure. No I/O. Deterministic.

/** Validate + normalise a vocabulary: [{name, values:[...]}]. Throws on garbage-free bad shape by
 *  returning {ok:false, reason}. Never throws (fuzz-safe). */
export function normalizeVocab(dims) {
  if (!Array.isArray(dims)) return { ok: false, reason: 'vocabulary must be a list of dimensions' };
  if (dims.length < 2) return { ok: false, reason: 'need at least 2 dimensions' };
  const out = [];
  const seen = new Set();
  for (const d of dims) {
    if (!d) return { ok: false, reason: 'each dimension needs a name' };
    if (typeof d.name !== 'string') return { ok: false, reason: 'each dimension needs a name' };
    const name = d.name.trim();
    if (name.length === 0) return { ok: false, reason: 'each dimension needs a name' };
    if (seen.has(name)) return { ok: false, reason: `duplicate dimension ${name}` };
    seen.add(name);
    const raw = Array.isArray(d.values) ? d.values.map((v) => String(v).trim()) : [];
    const values = raw.filter((v) => v.length > 0);
    const uniq = [...new Set(values)];
    if (uniq.length < 2) return { ok: false, reason: `dimension ${name} needs at least 2 distinct values` };
    out.push({ name, values: uniq });
  }
  return { ok: true, dims: out };
}

/** gcd via Euclid (pure). */
export function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y !== 0) { const t = x % y; x = y; y = t; }
  return x;
}

/** A step size coprime to `total`, derived from `seed`, used to walk the space evenly. */
export function coprimeStep(total, seed) {
  let step = Math.max(2, Math.abs(seed) % total);
  while (gcd(step, total) !== 1) step = step + 1;
  return step;
}

/** Total size of the meaning space (product of value counts). */
export function spaceSize(dims) {
  let n = 1;
  for (const d of dims) n = n * d.values.length;
  return n;
}

/** The meaning at a given mixed-radix index (0..spaceSize-1) over the dims. */
export function meaningAt(dims, index) {
  const m = {};
  let rem = index;
  for (let i = dims.length - 1; i >= 0; i--) {
    const k = dims[i].values.length;
    m[dims[i].name] = dims[i].values[rem % k];
    rem = Math.floor(rem / k);
  }
  return m;
}

/** English description of a meaning: values in dimension order, space-joined. */
export function english(dims, meaning) {
  return dims.map((d) => meaning[d.name]).join(' ');
}

/** A sealed selection: `shownN` taught meanings + `heldN` held-out (novel combinations whose every
 *  value still appears in the shown set, so they are composable). Deterministic for (dims, counts,
 *  seed). Returns {shown, heldOut, all} with stable ids (shown first, then held-out). */
export function selectMeanings(dims, shownN, heldN, seed) {
  const total = spaceSize(dims);
  const step = coprimeStep(total, seed);
  const start = Math.abs(seed) % total;
  // a full coprime walk visits every index once (step is coprime to total): even coverage, no shuffle
  const walk = Array.from({ length: total }, (_, k) => (start + k * step) % total);
  const shownIdx = walk.slice(0, Math.min(shownN, total));
  const shownVals = {};
  for (const d of dims) shownVals[d.name] = new Set();
  for (const idx of shownIdx) { const m = meaningAt(dims, idx); for (const d of dims) shownVals[d.name].add(m[d.name]); }
  // held-out: later walk indices whose every value appears in the shown set (composable)
  const held = [];
  for (const idx of walk.slice(shownIdx.length)) {
    if (held.length >= heldN) break;
    const m = meaningAt(dims, idx);
    if (dims.every((d) => shownVals[d.name].has(m[d.name]))) held.push(idx);
  }
  const mk = (idx, id, heldOut) => { const m = meaningAt(dims, idx); return { ...m, id, heldOut, english: english(dims, m) }; };
  const shown = shownIdx.map((idx, i) => mk(idx, i, false));
  const heldOut = held.map((idx, i) => mk(idx, shown.length + i, true));
  return { shown, heldOut, all: [...shown, ...heldOut] };
}

/** Attribute (Hamming) distance over the dimensions. */
export function meaningDistance(dims, a, b) {
  let d = 0;
  for (const dim of dims) if (a[dim.name] !== b[dim.name]) d = d + 1;
  return d;
}
