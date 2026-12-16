// universe.mjs — the reference task. A fixed set of 4-DIMENSIONAL meanings so a cube message
// carries structure (each face speaks to one dimension). Ground truth is the exact 4-tuple;
// scoring is exact. A SHOWN set grows the tongue; a HELD-OUT set (novel combinations of
// already-seen values) tests whether the cube generalises by composition. Pure. No I/O.

export const DIMENSIONS = [
  { name: 'shape', values: ['ring', 'star', 'wave', 'leaf'] },
  { name: 'color', values: ['gold', 'blue', 'green'] },
  { name: 'motion', values: ['still', 'rising', 'falling'] },
  { name: 'fill', values: ['hollow', 'solid'] },
];

// 12 shown meanings — every value of every dimension appears at least three times, so the pair
// has enough evidence to fix a sign for each value.
const SHOWN = [
  ['ring', 'gold', 'still', 'hollow'],
  ['ring', 'blue', 'rising', 'solid'],
  ['star', 'gold', 'falling', 'solid'],
  ['star', 'green', 'still', 'hollow'],
  ['wave', 'blue', 'still', 'solid'],
  ['wave', 'green', 'rising', 'hollow'],
  ['leaf', 'gold', 'rising', 'hollow'],
  ['leaf', 'blue', 'falling', 'solid'],
  ['ring', 'green', 'falling', 'hollow'],
  ['star', 'blue', 'rising', 'hollow'],
  ['wave', 'gold', 'falling', 'solid'],
  ['leaf', 'green', 'still', 'solid'],
];

// 4 held-out meanings — novel combinations built ONLY from values that appear in SHOWN, so they
// are composable from the learned sign inventory but were never confirmed as whole cubes.
const HELD_OUT = [
  ['ring', 'gold', 'falling', 'solid'],
  ['wave', 'green', 'still', 'hollow'],
  ['leaf', 'blue', 'rising', 'hollow'],
  ['star', 'green', 'falling', 'solid'],
];

function tupleToMeaning(t, id, heldOut) {
  const [shape, color, motion, fill] = t;
  const m = { id, shape, color, motion, fill, heldOut };
  m.english = english(m);
  return m;
}

/** Canonical English — the baseline message A would otherwise have to send. */
export function english(meaning) {
  return `a ${meaning.fill} ${meaning.motion} ${meaning.color} ${meaning.shape}`;
}

/** All 16 meanings: 12 shown (ids 0-11) then 4 held-out (ids 12-15), stable order. */
export function buildUniverse() {
  const shown = SHOWN.map((t, i) => tupleToMeaning(t, i, false));
  const heldOut = HELD_OUT.map((t, i) => tupleToMeaning(t, SHOWN.length + i, true));
  return { shown, heldOut, all: [...shown, ...heldOut] };
}

/** Attribute (Hamming) distance over the 4 dimensions: 0..4. */
export function meaningDistance(a, b) {
  let d = 0;
  for (const dim of DIMENSIONS) {
    if (a[dim.name] !== b[dim.name]) d = d + 1;
  }
  return d;
}
