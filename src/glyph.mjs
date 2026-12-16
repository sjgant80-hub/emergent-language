// glyph.mjs — the code alphabet, drawn from Thomas Frumkin's konomigami fold algebra.
// A "code" is a short string over the 13 konomigami glyphs (7 base folds + 6 mutations).
// Pure. No I/O. The models invent codes; this kernel only judges well-formedness and
// maps a code to its canonical integer token (via the base-glyph bloom number).
import { GLYPHS, MUTATIONS, sequenceToNumber } from '../vendor/konomigami/konomigami.mjs';

// The full alphabet the speakers may use: 7 base + 6 mutations = 13 symbols.
export const ALPHABET = [...GLYPHS, ...MUTATIONS];
const ALPHA_SET = new Set(ALPHABET);

export const MIN_LEN = 1;
export const MAX_LEN = 6;

/** Strip code fences, whitespace and any non-alphabet character a model may emit. */
export function normalize(raw) {
  if (typeof raw !== 'string') return '';
  let out = '';
  for (const ch of Array.from(raw)) {
    if (ALPHA_SET.has(ch)) out += ch;
  }
  return out;
}

/** Well-formed = non-empty, every glyph in the alphabet, length within [MIN_LEN, MAX_LEN]. */
export function isWellFormed(code) {
  if (typeof code !== 'string') return false;
  const chars = Array.from(code);
  if (chars.length < MIN_LEN || chars.length > MAX_LEN) return false;
  for (const ch of chars) {
    if (!ALPHA_SET.has(ch)) return false;
  }
  return true;
}

/** Count glyphs (unicode-safe), not UTF-16 code units. */
export function glyphCount(code) {
  return Array.from(typeof code === 'string' ? code : '').length;
}

/** Canonical integer token of a code: the konomigami bloom number of its base glyphs. */
export function codeToToken(code) {
  return sequenceToNumber(typeof code === 'string' ? code : '');
}

/** Does `code` use only mutation glyphs (no base fold)? Such codes have token 1 and no fold. */
export function isAllMutation(code) {
  const chars = Array.from(typeof code === 'string' ? code : '');
  if (chars.length === 0) return false;
  return chars.every((ch) => MUTATIONS.includes(ch));
}
