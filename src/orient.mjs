// orient.mjs — orientation recovery (the Platonic step, after Balestriero & LeCun: recover the
// alignment up to one rotation, THEN decode). With the two markers (cube2), recovery is unambiguous:
// exactly one of the 24 turns puts both sentinels back on their canonical faces. Without markers,
// recovery must guess from a complete decode and is ambiguous when cells repeat — this baseline
// isolates the marker's effect. Pure. No I/O.
import { ROTATIONS, apply } from './rotate.mjs';
import { MARKER_SLOT, MARKER_VAL, decodeBase, complete } from './cube2.mjs';

/** Marker-based recovery: the orientation whose inverse restores both sentinels, or null.
 *  Returns { r, canonical } where canonical = apply(observed, ROTATIONS[r]) has markers home. */
export function recoverByMarker(observed) {
  for (const [r, rot] of ROTATIONS.entries()) {
    const cand = apply(observed, rot);
    if (cand[MARKER_SLOT[0]] === MARKER_VAL[0] && cand[MARKER_SLOT[1]] === MARKER_VAL[1]) {
      return { r, canonical: cand };
    }
  }
  return null;
}

/** No-marker baseline (round-1 style): the first turn that yields a COMPLETE decode. Ambiguous when
 *  cells repeat across faces — this is the control that shows what the marker buys. */
export function recoverByDecode(observed, book, dims) {
  for (const [r, rot] of ROTATIONS.entries()) {
    const cand = apply(observed, rot);
    const decoded = decodeBase(book, dims, cand);
    if (complete(dims, decoded)) return { r, canonical: cand, meaning: decoded };
  }
  return null;
}

/** Full marker decode: recover orientation, then decode the canonical cube. null if unrecoverable. */
export function decodeTurned(observed, book, dims) {
  const rec = recoverByMarker(observed);
  if (!rec) return null;
  return decodeBase(book, dims, rec.canonical);
}

/** How many of the 24 turns of a cube are recovered to the SAME meaning — the recovery ceiling.
 *  With markers this is 24/24; the round-1 no-marker path is lower. `recover` is a fn(observed)->
 *  {meaning}|null. truth is the intended meaning. Returns {ok, total}. */
export function ceilingOverTurns(baseFaces, recover) {
  let ok = 0;
  for (const rot of ROTATIONS) {
    const got = recover(apply(baseFaces, rot));
    if (got) ok = ok + 1;
  }
  return { ok, total: ROTATIONS.length };
}
