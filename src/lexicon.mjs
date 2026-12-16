// lexicon.mjs — the pair's grown sign inventory: which glyph denotes each attribute value, plus
// any ligatures (one glyph standing for a whole row). This is the emergent artifact — A proposes
// signs, B's correct decodes confirm them. The grid's POSITION disambiguates dimensions, so the
// SAME glyph may legally mean different things in different cells (that reuse is what compresses).
// Within one dimension, each value needs a distinct glyph. Pure, immutable.

export function emptyLexicon() {
  return { signs: {}, ligatures: {}, confirmations: {} }; // signs[dim][value]=glyph ; ligatures[key]={glyph,dims,values}
}

/** A assigns a glyph to one (dimension, value). Returns a new lexicon. */
export function setSign(lex, dim, value, glyph) {
  const dimMap = { ...(lex.signs[dim] || {}), [value]: glyph };
  return { ...lex, signs: { ...lex.signs, [dim]: dimMap } };
}

export function glyphFor(lex, dim, value) {
  const m = lex.signs[dim];
  return m && m[value] !== undefined ? m[value] : null;
}

/** The value in `dim` whose glyph is `glyph`, or null. First exact match wins. */
export function valueFor(lex, dim, glyph) {
  if (glyph === '') return null;
  if (glyph === undefined) return null;
  if (glyph === null) return null;
  const m = lex.signs[dim];
  if (!m) return null;
  for (const [value, g] of Object.entries(m)) if (g === glyph) return value;
  return null;
}

/** Within a dimension, is `glyph` free to assign to `value` (not already another value's sign)? */
export function signIsDistinct(lex, dim, value, glyph) {
  const m = lex.signs[dim];
  if (!m) return true;
  for (const [v, g] of Object.entries(m)) if (v !== value && g === glyph) return false;
  return true;
}

function ligKey(dims, values) {
  return dims.map((d, i) => `${d}=${values[i]}`).join(',');
}

/** A merges a whole row (its exact dim:value pair) into one ligature glyph. New lexicon. */
export function setLigature(lex, dims, values, glyph) {
  const key = ligKey(dims, values);
  const valMap = {};
  dims.forEach((d, i) => { valMap[d] = values[i]; });
  return { ...lex, ligatures: { ...lex.ligatures, [key]: { glyph, dims: dims.slice(), values: valMap } } };
}

/** The ligature glyph for an exact (dims,values) row, or null. */
export function ligatureGlyph(lex, dims, values) {
  const e = lex.ligatures[ligKey(dims, values)];
  return e ? e.glyph : null;
}

/** The {dim:value,...} a ligature glyph stands for, or null. */
export function ligatureValues(lex, glyph) {
  for (const e of Object.values(lex.ligatures)) if (e.glyph === glyph) return e.values;
  return null;
}

/** B's notebook: the value->glyph tables per dimension, plus ligatures. Excludes nothing by
 *  value (the whole point of a sign inventory is that it generalises to unseen combinations). */
export function serializeForB(lex, dimensions) {
  const lines = [];
  for (const dim of dimensions) {
    const m = lex.signs[dim.name] || {};
    const pairs = dim.values.filter((v) => m[v]).map((v) => `${m[v]}=${v}`);
    if (pairs.length) lines.push(`${dim.name}: ${pairs.join('  ')}`);
  }
  const ligs = Object.values(lex.ligatures).map((e) => `${e.glyph}=${Object.entries(e.values).map(([k, v]) => `${k}:${v}`).join('+')}`);
  if (ligs.length) lines.push(`ligatures: ${ligs.join('  ')}`);
  return lines.join('\n');
}

export function confirm(lex, dim, value) {
  const key = `${dim}=${value}`;
  return { ...lex, confirmations: { ...lex.confirmations, [key]: (lex.confirmations[key] || 0) + 1 } };
}

export function signCount(lex) {
  return Object.values(lex.signs).reduce((a, m) => a + Object.keys(m).length, 0);
}
