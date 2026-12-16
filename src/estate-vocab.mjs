// estate-vocab.mjs — the EXAMPLE CUSTOMER for the round-2 proof: the estate's own domain
// vocabulary (four dimensions whose values are real estate terms that recur across the ~1,890
// repos). This is exactly the shape a business brings to the product (its own dimensions + values);
// here the estate is the business. Data only — not a gated kernel. The sealed selection is drawn
// from this by vocab.selectMeanings with a fixed seed, before any model runs.
export const ESTATE_DIMS = [
  { name: 'domain', values: ['trust', 'memory', 'finance', 'geometry', 'growth', 'identity', 'language', 'night'] },
  { name: 'kind', values: ['engine', 'gate', 'organ', 'product', 'proof'] },
  { name: 'status', values: ['live', 'sealed', 'red', 'design'] },
  { name: 'layer', values: ['kernel', 'page', 'mesh'] },
];
// 8 x 5 x 4 x 3 = 480 possible meanings. The seal selects 160 shown + 16 held-out (>= 10x round 1).
// The two agent models run NON-BATCHED (3B emits one aligned tuple per call: 0.88 vs 0.00 batched)
// on a RunPod GPU pod so the full-size set finishes fast and the laptop stays free for the night.
export const ESTATE_SELECT = { shownN: 160, heldN: 16, seed: 20262 };
