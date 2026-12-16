// cube.mjs — bridges the 2-row face-net (grid.mjs) to a 6-face CUBE so the rotation grammar
// (rotate.mjs) and the render apply. Face slots follow rotate.mjs order [U,D,F,B,R,L]:
//   U=shape  D=fill  F=color  R=motion  (B,L unused). Each attribute sits on one face as its
// grown sign; the cube can then be turned by any of the 24 orientations. Pure. No I/O.
import { glyphFor, valueFor } from './lexicon.mjs';
import { ROTATIONS, apply } from './rotate.mjs';

// which dimension each of the 6 face slots carries (null = unused face)
export const SLOT_DIM = ['shape', 'fill', 'color', null, 'motion', null];

/** Build the 6 face glyphs for a meaning from the lexicon. Unknown/unused faces are '·'. */
export function facesFromMeaning(meaning, lexicon) {
  return SLOT_DIM.map((dim) => {
    if (dim === null) return '·';
    return glyphFor(lexicon, dim, meaning[dim]) || '·';
  });
}

/** Read a 6-face array back to a meaning tuple via the lexicon (null for any unresolved dim). */
export function readFaces(faces, lexicon) {
  const out = {};
  SLOT_DIM.forEach((dim, slot) => {
    if (dim !== null) out[dim] = valueFor(lexicon, dim, faces[slot]);
  });
  return out;
}

/** Is a decoded tuple fully resolved across the four dimensions? */
export function complete(decoded) {
  return SLOT_DIM.every((dim) => dim === null || (decoded[dim] !== null && decoded[dim] !== undefined));
}

/** Turn a cube: faces seen after applying orientation ROTATIONS[rIndex]. */
export function rotatedFaces(faces, rIndex) {
  return apply(faces, ROTATIONS[rIndex]);
}

/** Deterministic rotation-decoder (the CEILING for the rotation probe): given a cube seen in an
 *  unknown orientation, try all 24 turns and return the first that reads to a complete meaning,
 *  with the orientation index used. null if none reads cleanly. */
export function recoverFromRotated(observed, lexicon) {
  for (let i = 0; i < ROTATIONS.length; i++) {
    const candidate = apply(observed, ROTATIONS[i]);
    const decoded = readFaces(candidate, lexicon);
    if (complete(decoded)) return { meaning: decoded, orientation: i };
  }
  return null;
}

/** The three isometrically-visible faces (Up, Front, Right) — for the render. */
export function visibleFaces(faces) {
  return { U: faces[0], F: faces[2], R: faces[4] };
}
