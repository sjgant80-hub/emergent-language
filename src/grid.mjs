// grid.mjs — the 2D GRID writing system. A message is NOT a token stream: it is a grid of
// glyph-cells where POSITION carries structure (which dimension a cell speaks to) and each cell
// is one multi-dimensional konomigami token. This is the form Simon saw in Gary's AI: dots in a
// grid, each cell a packed meaning. Pure. No I/O.
//
// Fixed script convention (agreed structure, like cuneiform rows): 2 rows x 2 columns.
//   row 0 = the OBJECT    : cell[0][0] -> shape, cell[0][1] -> colour
//   row 1 = the MOVEMENT  : cell[1][0] -> motion, cell[1][1] -> fill
// What is GROWN by the models (the emergent part): which glyph denotes each attribute value
// (the sign inventory, in lexicon.mjs), and optional LIGATURES that merge a whole row into one
// cell to save space — the pressure that makes the tongue compress over rounds.
import { glyphFor, valueFor, ligatureGlyph, ligatureValues } from './lexicon.mjs';

// Each row is a (dimension-pair). This is the fixed structure; the signs inside are learned.
export const ROWS = [
  ['shape', 'color'],
  ['motion', 'fill'],
];

/** All dimension names in grid reading order. */
export function gridDims() {
  return ROWS.flat();
}

/** Encode a meaning into a grid using the current lexicon. A row becomes ONE ligature cell when
 *  the lexicon has a ligature for that row's exact (dim:value) pair; otherwise one cell per dim.
 *  A cell with no learned glyph is rendered as '' (unresolved) — honest, not a silent default. */
export function encodeGrid(meaning, lexicon) {
  return ROWS.map((dims) => {
    const values = dims.map((d) => meaning[d]);
    const lig = ligatureGlyph(lexicon, dims, values);
    if (lig) return [{ dims: dims.slice(), glyph: lig, ligature: true }];
    return dims.map((d) => ({ dims: [d], glyph: glyphFor(lexicon, d, meaning[d]) || '', ligature: false }));
  });
}

/** Decode a grid back to a meaning tuple using the lexicon. Returns a partial/empty-valued tuple
 *  when a cell cannot be resolved (never guesses). Deterministic — the perfect-lexicon decoder. */
export function decodeGrid(grid, lexicon) {
  const out = {};
  for (const row of grid) {
    for (const cell of row) {
      if (cell.ligature) {
        const vals = ligatureValues(lexicon, cell.glyph);
        if (vals) for (const d of cell.dims) out[d] = vals[d];
      } else {
        const d = cell.dims[0];
        out[d] = valueFor(lexicon, d, cell.glyph);
      }
    }
  }
  return out;
}

/** Is the grid fully resolved (every grid dimension got a value)? */
export function isComplete(decoded) {
  return gridDims().every((d) => decoded[d] !== undefined && decoded[d] !== null);
}

/** Serialize for transport + byte measure: cells of a row concatenated, rows joined by '\n'. */
export function serializeGrid(grid) {
  return grid.map((row) => row.map((c) => c.glyph).join('')).join('\n');
}

/** Number of cells (ligatures shrink this — the visible compression). */
export function cellCount(grid) {
  return grid.reduce((a, row) => a + row.length, 0);
}

/** A compact one-line human form, e.g. "[●〜][◐◯]". */
export function renderGridLine(grid) {
  return grid.map((row) => '[' + row.map((c) => c.glyph || '·').join('') + ']').join('');
}
