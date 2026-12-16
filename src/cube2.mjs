// cube2.mjs — round-2 cube. EXACTLY four attribute dimensions on four faces; TWO marker faces carry
// a fixed sentinel so a turned cube's orientation is UNAMBIGUOUS (round-1's E5 red was reused cells
// + no marker). BOTH rows nest (object = dims 0,1; movement = dims 2,3), so a cube shrinks from 4
// cells to 2 (round-1 nested the object row only). The table is a lexicon whose "glyph" is the string
// form of a 0..63 dot-cell. Faces order [U,D,F,B,R,L]. A vocabulary with >4 dimensions is chained as
// a block elsewhere; this kernel is the single cube. Pure. No I/O.
import { ROTATIONS, apply } from './rotate.mjs';
import { glyphFor, valueFor, ligatureGlyph, ligatureValues } from './lexicon.mjs';

export const BLANK = '·';
export const DIMS_PER_CUBE = 4;
// dim index -> face slot: dim0->U(0) dim1->F(2) dim2->D(1) dim3->L(5)
export const ATTR_SLOT = [0, 2, 1, 5];
export const MARKER_SLOT = [3, 4];        // B, R
export const MARKER_VAL = ['63', '62'];   // two distinct sentinels pin all 24 orientations
export const ROWS = [[0, 1], [2, 3]];     // object row (dims 0,1), movement row (dims 2,3)

function cellStr(book, dims, meaning, i) {
  const g = glyphFor(book, dims[i].name, meaning[dims[i].name]);
  return g === null ? BLANK : g;
}

/** Base cube (no markers): 4 attribute faces, each row collapsing to one nested cell when the
 *  table has a nesting for that row's exact value-pair. Unused faces are BLANK. dims.length === 4. */
export function encodeBase(book, dims, meaning) {
  const faces = [BLANK, BLANK, BLANK, BLANK, BLANK, BLANK];
  for (const [a, b] of ROWS) {
    const values = [meaning[dims[a].name], meaning[dims[b].name]];
    const nest = ligatureGlyph(book, [dims[a].name, dims[b].name], values);
    if (nest !== null) { faces[ATTR_SLOT[a]] = nest; continue; } // both-row nesting -> one cell
    faces[ATTR_SLOT[a]] = cellStr(book, dims, meaning, a);
    faces[ATTR_SLOT[b]] = cellStr(book, dims, meaning, b);
  }
  return faces;
}

/** The cells actually transmitted (non-blank) — the honest payload for byte/bit measure. */
export function transmitted(faces) {
  return faces.filter((f) => f !== BLANK);
}

/** Decode a base cube back to a meaning via the table. A row is NESTED iff its lead cell resolves as
 *  a nesting glyph (ligatureValues non-null); otherwise the two cells are read individually. */
export function decodeBase(book, dims, faces) {
  const out = {};
  for (const [a, b] of ROWS) {
    const sa = faces[ATTR_SLOT[a]];
    const lig = ligatureValues(book, sa);
    if (lig) {
      out[dims[a].name] = lig[dims[a].name];
      out[dims[b].name] = lig[dims[b].name];
    } else {
      out[dims[a].name] = valueFor(book, dims[a].name, sa);
      out[dims[b].name] = valueFor(book, dims[b].name, faces[ATTR_SLOT[b]]);
    }
  }
  return out;
}

/** Add the two orientation markers to a (base) cube. */
export function withMarkers(faces) {
  const f = faces.slice();
  f[MARKER_SLOT[0]] = MARKER_VAL[0];
  f[MARKER_SLOT[1]] = MARKER_VAL[1];
  return f;
}

/** Turn a cube by orientation index (0..23). */
export function turn(faces, rIndex) {
  return apply(faces, ROTATIONS[rIndex]);
}

/** Is a decoded tuple complete over the given dims? */
export function complete(dims, decoded) {
  return dims.every((d) => decoded[d.name] !== null && decoded[d.name] !== undefined);
}
