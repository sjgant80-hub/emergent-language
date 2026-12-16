// seal.mjs — pre-register the claims + bars and write SEAL.json. Run ONCE, BEFORE any model
// call. The run driver refuses to start unless SEAL.json verifies. Uses the gated claims kernel.
import { writeFileSync } from 'node:fs';
import { buildSeal, verifySeal } from '../src/claims.mjs';

const CLAIMS = [
  {
    id: 'e1', measure: 'mean cube-reading accuracy on the shown set over the final two rounds', direction: 'higher', bar: 0.70,
    statement: 'Speaker B, using only the pair\'s shared sign table, reads a CUBE back to A\'s exact 4-tuple meaning at >= 0.70 on the 12 shown meanings (free-choice chance = 1/72 ≈ 0.014).',
  },
  {
    id: 'e2a', measure: 'final-round compression ratio (English bytes / cube bytes)', direction: 'higher', bar: 3.0,
    statement: 'The grown cube uses materially fewer bytes than English: final-round English/cube byte ratio >= 3.0 (reached only if the pair nests both cube rows).',
  },
  {
    id: 'e2b', measure: 'growth of the compression ratio via nesting (final minus first round)', direction: 'higher', bar: 0.5, margin: 0.5,
    statement: 'The tongue gets MORE efficient over rounds as the pair adopts NESTINGS: final-round ratio exceeds round-1 ratio by >= 0.5 (grows, does not orbit).',
  },
  {
    id: 'e3', measure: 'privacy edge = B shown accuracy minus outsider accuracy (final round)', direction: 'higher', bar: 0.30,
    statement: 'It is THEIR language: B (with the shared sign table) beats a fresh outsider model (same cubes, no table) by >= 0.30 on the shown set.',
  },
  {
    id: 'e4', measure: 'held-out composition accuracy (final round)', direction: 'higher', bar: 0.50, atRisk: true,
    statement: 'AT-RISK: B reads 4 held-out cubes — novel combinations never confirmed as whole cubes — by composing learned face-signs, at >= 0.50. Pre-registered as uncertain for a 494M reader.',
  },
  {
    id: 'e5', measure: 'rotation-probe accuracy: B reads a cube after an unknown turn (final-round signs)', direction: 'higher', bar: 0.50, atRisk: true,
    statement: 'AT-RISK: the grammar is rotation. B reads cubes TURNED by an unknown orientation (of the 24) at >= 0.50. Pre-registered as likely red for a 494M reader even though the deterministic kernel recovers them; the gap names the next cycle.',
  },
];

const seal = buildSeal(CLAIMS, new Date().toISOString());
if (!verifySeal(seal)) { console.error('internal: seal failed to verify'); process.exit(1); }
writeFileSync('SEAL.json', JSON.stringify(seal, null, 1) + '\n');
console.log('SEAL.json written. digest:', seal.digest);
for (const c of seal.claims) console.log(`  ${c.id}  bar ${c.direction} ${c.bar}  ${c.hash.slice(0, 12)}…  ${c.atRisk ? '[at-risk] ' : ''}${c.statement}`);
