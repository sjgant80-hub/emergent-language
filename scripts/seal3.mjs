// seal3.mjs — round 3 pre-registration. Seals claims + pins the FRESH held-out set (datasetHash from
// round3-dataset.json) BEFORE any training. Writes SEAL3.json. Fixes round-2's named cause by training.
import { writeFileSync, readFileSync } from 'node:fs';
import { buildSeal, verifySeal } from '../src/claims.mjs';

const ds = JSON.parse(readFileSync('data/round3-dataset.json', 'utf8'));
const CLAIMS = [
  { id: 'r1', measure: 'trained-3B reader accuracy on the fresh held-out set (never trained on)', direction: 'higher', bar: 0.70,
    statement: `The named-cause fix: after LoRA-training on the ${ds.trainN} shown cubes, the 3B reader reads the ${ds.freshN} FRESH held-out meanings at >= 0.70 (round 2 base-3B was 0.48).` },
  { id: 'r2', measure: 'training lift = trained-3B minus base-3B on the fresh set', direction: 'higher', bar: 0.20,
    statement: 'Training, not scale, is what fixes it: trained-3B beats the untrained 3B by >= 0.20 on the same fresh held-out set.' },
  { id: 'r3', measure: 'scale arm: base-14B accuracy on the fresh set', direction: 'higher', bar: 0.70, atRisk: true,
    statement: 'AT-RISK (the scale arm): an untrained 14B reads the fresh held-out set at >= 0.70 — does raw scale alone read the tongue cold?' },
];
const seal = buildSeal(CLAIMS, new Date().toISOString());
seal.datasetHash = ds.datasetHash; seal.round = 3; seal.measure = 'fresh-held-out-accuracy';
if (!verifySeal(seal)) { console.error('seal failed'); process.exit(1); }
writeFileSync('SEAL3.json', JSON.stringify(seal, null, 1) + '\n');
console.log('SEAL3.json digest', seal.digest.slice(0, 16) + '…', 'dataset', ds.datasetHash.slice(0, 12) + '…', '| train', ds.trainN, 'fresh', ds.freshN);
for (const c of seal.claims) console.log(' ', c.id, c.direction === 'higher' ? '≥' : '≤', c.bar, c.atRisk ? '[at-risk]' : '', c.statement.slice(0, 70) + '…');
