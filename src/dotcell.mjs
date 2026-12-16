// dotcell.mjs — Thomas Frumkin's KONOMI DOT PROTOCOL as the written form of the tongue.
// A CELL is a 2x3 grid of ●/○ over six rings [◊β / ƒκ / Ωψ]; its 6-bit pattern is a number 0..63.
// Each symbol of the pair's alphabet is rendered as a dot-cell using Thomas's SPINE.CELLS mapping
// (the 7 base konomigami glyphs ARE the spine primes 2,3,5,7,11,13,17; the 6 mutations extend it).
// Bit order per the spec: R0 is the high bit (value 32) … R5 the low bit (value 1):
//   ◊=R0=32  β=R1=16  ƒ=R2=8  κ=R3=4  Ω=R4=2  ψ=R5=1
// Pure. No I/O.
import { ALPHABET } from './glyph.mjs';

export const RING_NAMES = ['◊', 'β', 'ƒ', 'κ', 'Ω', 'ψ']; // R0..R5
export const RING_VALUES = [32, 16, 8, 4, 2, 1];

// the alphabet's 13 symbols -> dot-cell values. Base glyphs ●〜┃♡△◐◯ take the spine primes
// (Thomas's KOTOBA: KON/OTO/MON/KOKORO/KOTO/KATA/MA = 2,3,5,7,11,13,17); mutations extend with
// the next primes, all within one 6-ring cell (<= 63).
export const CELL_VALUES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41];

/** The dot-cell value (0..63) for a symbol glyph, or -1 if it is not in the alphabet. */
export function cellValue(glyph) {
  const i = ALPHABET.indexOf(glyph);
  if (i < 0) return -1;
  return CELL_VALUES[i];
}

/** The six ring bits [R0..R5] of a cell value (R0 high). Each entry is 0 or 1. */
export function bits(value) {
  const out = [];
  for (let r = 0; r < 6; r++) out.push((value >> (5 - r)) & 1);
  return out;
}

/** The 2x3 dot layout [[R0,R1],[R2,R3],[R4,R5]] of booleans (true = ● filled). */
export function dotRows(value) {
  const b = bits(value);
  return [[!!b[0], !!b[1]], [!!b[2], !!b[3]], [!!b[4], !!b[5]]];
}

/** How many rings are lit in a cell (its konomi weight). */
export function popcount(value) {
  let n = 0;
  for (const bit of bits(value)) n += bit;
  return n;
}

/** The names of the active rings in a cell, e.g. 17 -> ['β','ψ'] (bloom+verify). */
export function activeRings(value) {
  const b = bits(value);
  return RING_NAMES.filter((_, r) => b[r] === 1);
}

/** A plain-text 2x3 render of a cell using ● (lit) and ○ (unlit), rows joined by '/'. */
export function renderText(value) {
  return dotRows(value).map((row) => row.map((on) => (on ? '●' : '○')).join('')).join('/');
}
