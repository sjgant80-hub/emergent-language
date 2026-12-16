// traindata.mjs — round 3. Build the reader's TRAINING set (the 160 shown meanings) and a FRESH
// held-out TEST set (new meanings never in training + held-out rotations), from the product's
// deterministic tongue (page/tongue.mjs growTongue — complete, no deterministic fill). Writes
// data/train.jsonl (chat pairs: cube -> tuple), data/test3.json, and prints a datasetHash to seal.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { selectMeanings, spaceSize, meaningAt } from '../src/vocab.mjs';
import { ESTATE_DIMS, ESTATE_SELECT } from '../src/estate-vocab.mjs';
import { growTongue, encodeCube } from '../page/tongue.mjs';

const dims = ESTATE_DIMS;
const sel = selectMeanings(dims, ESTATE_SELECT.shownN, ESTATE_SELECT.heldN, ESTATE_SELECT.seed);
const trainMeanings = sel.shown; // train ONLY on the 160 shown
const tongue = growTongue(dims, [...sel.shown, ...sel.heldOut]); // the product's complete tongue

// FRESH held-out test: new meanings NOT in the 160 shown, drawn by a different seed, + their turns
const trainKeys = new Set(sel.shown.map((m) => dims.map((d) => m[d.name]).join('|')));
const total = spaceSize(dims);
const rng = (() => { let a = 777 >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
const fresh = [];
const seen = new Set();
while (fresh.length < 48) {
  const idx = Math.floor(rng() * total);
  const m = meaningAt(dims, idx);
  const key = dims.map((d) => m[d.name]).join('|');
  if (trainKeys.has(key) || seen.has(key)) continue;
  seen.add(key); fresh.push(m);
}

// the reader's prompt — the SAME shape run2/run3 use, so training matches evaluation
const tableText = dims.map((d) => `${d.name}: ${d.values.map((v) => `${tongue.signs[d.name][v]}=${v}`).join('  ')}`).join('\n');
const ligs = Object.values(tongue.nests).map((e) => `${e.cell}=${e.dims[0]}:${e.values[0]}+${e.dims[1]}:${e.values[1]}`);
const fullTable = tableText + (ligs.length ? `\nnestings: ${ligs.join('  ')}` : '');
const ATTR = ['U', 'F', 'D', 'L'], ROWS = [[0, 1], [2, 3]];
function cubeText(m) {
  const c = encodeCube(tongue, dims, m); const parts = [];
  for (const [ai, bi] of ROWS) { const a = c[ATTR[ai]], b = c[ATTR[bi]]; if (b === undefined) parts.push(`${dims[ai].name}+${dims[bi].name}(nested)=${a}`); else { parts.push(`${dims[ai].name}=${a}`); parts.push(`${dims[bi].name}=${b}`); } }
  return parts.join('  ');
}
const vals = dims.map((d) => `${d.name} in [${d.values.join(', ')}]`).join('; ');
function prompt(m) {
  return `Translate the cube code to meaning words using the codebook. ${vals}.\nCodebook:\n${fullTable}\nCube: ${cubeText(m)}\nReply ONLY JSON {"domain":"..","kind":"..","status":"..","layer":".."}`;
}
const target = (m) => JSON.stringify({ domain: m.domain, kind: m.kind, status: m.status, layer: m.layer });

const jsonl = trainMeanings.map((m) => JSON.stringify({ messages: [{ role: 'user', content: prompt(m) }, { role: 'assistant', content: target(m) }] })).join('\n');
writeFileSync('data/train.jsonl', jsonl + '\n');
// ready-made eval items (prompt + target) so the GPU pod runs the model only, no cube logic in Python
const evalItems = fresh.map((m) => ({ prompt: prompt(m), target: target(m) }));
writeFileSync('data/test3.json', JSON.stringify({ dims: dims.map((d) => d.name), fullTable, vals, evalItems, meta: { trainN: trainMeanings.length, freshN: fresh.length } }, null, 1));

const dh = createHash('sha256').update(JSON.stringify({ train: trainMeanings.map((m) => m.english), fresh: fresh.map((m) => dims.map((d) => m[d.name]).join('|')) })).digest('hex');
writeFileSync('data/round3-dataset.json', JSON.stringify({ datasetHash: dh, trainN: trainMeanings.length, freshN: fresh.length }, null, 1));
console.log(`train ${trainMeanings.length} cubes -> data/train.jsonl; fresh held-out ${fresh.length} -> data/test3.json; datasetHash ${dh.slice(0, 16)}…`);
console.log('sample prompt:\n' + prompt(fresh[0]).slice(0, 220) + '…\n-> ' + target(fresh[0]));
