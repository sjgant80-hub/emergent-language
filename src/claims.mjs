// claims.mjs — pre-registration. Claims + bars are sealed (sha256) BEFORE any model runs, so a
// result cannot be back-fitted to a bar. The judge compares an observed value to the sealed bar
// in the sealed direction; a red stays red (reds are fuel). Pure (node:crypto is deterministic).
import { createHash } from 'node:crypto';

/** Deterministic JSON: object keys sorted recursively, so the hash is stable. */
export function canonicalize(v) {
  if (Array.isArray(v)) return '[' + v.map(canonicalize).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonicalize(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}

export function sha256(s) {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

/** Hash the pinned fields of a claim (id/measure/direction/bar/margin/atRisk) — NOT any result. */
export function hashClaim(claim) {
  const pinned = {
    id: claim.id,
    measure: claim.measure,
    direction: claim.direction,
    bar: claim.bar,
    margin: claim.margin ?? null,
    atRisk: !!claim.atRisk,
  };
  return sha256(canonicalize(pinned));
}

/** Build a seal over an ordered list of claims. The digest binds all claim hashes together. */
export function buildSeal(claims, sealedAt) {
  const sealed = claims.map((c) => ({ ...c, hash: hashClaim(c) }));
  const digest = sha256(sealed.map((c) => c.hash).join('|'));
  return { sealedAt, claims: sealed, digest };
}

/** Verify a seal: every claim hash recomputes, and the digest over them matches. */
export function verifySeal(seal) {
  if (!seal || !Array.isArray(seal.claims)) return false;
  for (const c of seal.claims) {
    if (hashClaim(c) !== c.hash) return false;
  }
  const digest = sha256(seal.claims.map((c) => c.hash).join('|'));
  return digest === seal.digest;
}

/** Judge an observed value against a sealed claim. direction 'higher' = observed>=bar passes. */
export function judge(claim, observed) {
  const pass = claim.direction === 'higher' ? observed >= claim.bar : observed <= claim.bar;
  return { id: claim.id, measure: claim.measure, direction: claim.direction, bar: claim.bar, observed, atRisk: !!claim.atRisk, pass };
}
