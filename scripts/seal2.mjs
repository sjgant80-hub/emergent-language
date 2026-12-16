// seal2.mjs — round-2 pre-registration. Seals the claims + bars AND pins the fresh meaning set
// (hash of the selected estate meanings) BEFORE any model runs. Measure for E2 is now Thomas's
// DOT-FIELD BITS (6 bits per cell), not glyph-bytes. Run ONCE, before run2. Writes SEAL2.json.
import { writeFileSync } from 'node:fs';
import { buildSeal, verifySeal, sha256, canonicalize } from '../src/claims.mjs';
import { selectMeanings } from '../src/vocab.mjs';
import { ESTATE_DIMS, ESTATE_SELECT } from '../src/estate-vocab.mjs';

const sel = selectMeanings(ESTATE_DIMS, ESTATE_SELECT.shownN, ESTATE_SELECT.heldN, ESTATE_SELECT.seed);
const datasetHash = sha256(canonicalize({ dims: ESTATE_DIMS, select: ESTATE_SELECT, ids: sel.all.map((m) => m.english) }));

const CLAIMS = [
  { id: 'e1', measure: 'shown-set cube-reading accuracy over the final two rounds', direction: 'higher', bar: 0.70,
    statement: `Speaker B reads a cube back to its exact ${ESTATE_DIMS.length}-tuple on the shown set (${ESTATE_SELECT.shownN} meanings) at >= 0.70, using only the shared table (free-choice chance ~ 1/480).` },
  { id: 'e2a', measure: 'final-round compression in Thomas dot-field bits (English bits / cube bits)', direction: 'higher', bar: 8.0,
    statement: 'In Thomas\'s dot-field measure (6 bits per cell), the final cube is >= 8x smaller than the English — reached by nesting both cube rows to 2 cells.' },
  { id: 'e2b', measure: 'growth of the dot-field bit ratio (final minus first round)', direction: 'higher', bar: 4.0, margin: 4.0,
    statement: 'Compression GROWS as the pair nests BOTH rows (round-1 nested the object row only): final bit ratio exceeds round-1 by >= 4.0.' },
  { id: 'e3', measure: 'privacy edge = B shown accuracy minus outsider accuracy (final round)', direction: 'higher', bar: 0.30,
    statement: 'It is THEIR language: B (with the shared table) beats a fresh outsider model (same cubes, no table) by >= 0.30 on the shown set.' },
  { id: 'e4', measure: 'held-out composition accuracy (final round)', direction: 'higher', bar: 0.50, atRisk: true,
    statement: `AT-RISK: B reads ${ESTATE_SELECT.heldN} held-out cubes (novel combinations never confirmed whole) by composing learned face-signs, at >= 0.50.` },
  { id: 'e5a', measure: 'model reads a MARKER-turned cube (marker + orientation recovery)', direction: 'higher', bar: 0.50, atRisk: true,
    statement: 'AT-RISK (the round-1 E5 fix): with a disambiguating marker cell and an orientation-recovery stage, Speaker B reads cubes TURNED by an unknown orientation at >= 0.50.' },
  { id: 'e5b', measure: 'deterministic orientation-recovery ceiling with the marker', direction: 'higher', bar: 0.99,
    statement: 'The marker makes rotation UNAMBIGUOUS: the kernel recovers all 24 orientations (ceiling ~1.0, vs round-1\'s 0.69 without a marker) — the named E5 cause fixed at the mechanism level.' },
];

const seal = buildSeal(CLAIMS, new Date().toISOString());
seal.datasetHash = datasetHash;
seal.measure = 'dot-field-bits';
seal.round = 2;
if (!verifySeal(seal)) { console.error('internal: seal failed to verify'); process.exit(1); }
writeFileSync('SEAL2.json', JSON.stringify(seal, null, 1) + '\n');
console.log('SEAL2.json written. digest:', seal.digest, '| datasetHash:', datasetHash.slice(0, 16) + '…');
console.log(`fresh set: ${sel.shown.length} shown + ${sel.heldOut.length} held-out = ${sel.all.length} meanings over ${ESTATE_DIMS.length} estate dimensions`);
for (const c of seal.claims) console.log(`  ${c.id}  ${c.direction === 'higher' ? '≥' : '≤'} ${c.bar}${c.atRisk ? ' [at-risk]' : ''}  ${c.statement.slice(0, 80)}…`);
