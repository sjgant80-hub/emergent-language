// rotate.mjs — the cube rotation group (MACCubeFACE grammar: "language is cubes rotated").
// A cube has 6 faces; the proper rotations of a cube form a group of exactly 24 orientations.
// We represent each rotation as a permutation p of the 6 face slots, acting as
// apply(faces, p)[i] = faces[p[i]]. Two generators (a quarter-turn about each of two
// perpendicular axes) generate the whole group; the test PROVES |group| = 24.
// Faces: 0=Up 1=Down 2=Front 3=Back 4=Right 5=Left. Pure. No I/O.

export const FACE_NAMES = ['U', 'D', 'F', 'B', 'R', 'L'];
export const IDENTITY = [0, 1, 2, 3, 4, 5];

// Quarter turn about the Right–Left axis: content cycles U->F->D->B->U; R,L fixed.
export const RX = [3, 2, 0, 1, 4, 5]; // new[i] = old[RX[i]]
// Quarter turn about the Up–Down axis: content cycles F->R->B->L->F; U,D fixed.
export const RY = [0, 1, 5, 4, 2, 3];

/** Apply a rotation permutation to a 6-face array: new face i holds old face p[i]. */
export function apply(faces, p) {
  return p.map((src) => faces[src]);
}

/** Compose two rotations into one permutation: result = first `p`, then `q`. */
export function compose(p, q) {
  // apply(apply(f,p),q)[i] = apply(f,p)[q[i]] = f[p[q[i]]]
  return q.map((qi) => p[qi]);
}

function key(p) {
  return p.join(',');
}

// Build the full group by closing the two generators. Done once at module load.
function buildGroup() {
  const gens = [RX, RY];
  const seen = new Map();
  const out = [];
  const queue = [IDENTITY];
  seen.set(key(IDENTITY), true);
  while (queue.length) {
    const p = queue.shift();
    out.push(p);
    for (const g of gens) {
      const r = compose(p, g);
      const k = key(r);
      if (!seen.has(k)) {
        seen.set(k, true);
        queue.push(r);
      }
    }
  }
  return out;
}

export const ROTATIONS = buildGroup();

/** How many distinct orientations (must be 24 for a real cube group). */
export function orientationCount() {
  return ROTATIONS.length;
}

/** Rotation by index into ROTATIONS (0 = identity). */
export function rotation(i) {
  return ROTATIONS[i];
}

/** Canonical form of a cube's faces: the lexicographically-smallest face-string over all 24
 *  orientations. Two cubes are the same base object iff their canonical forms are equal. */
export function canonical(faces) {
  const forms = ROTATIONS.map((r) => apply(faces, r).join('|'));
  forms.sort();
  return forms[0];
}

/** Are two cubes the same object up to rotation? */
export function sameUpToRotation(a, b) {
  return canonical(a) === canonical(b);
}
