// verify.mjs — CI's un-forgeable check. (1) the seal verifies; (2) if a run exists, its verdicts
// are exactly what re-judging the sealed bars gives (no hand-edited PASS); (3) the gate record is
// clean. Exits non-zero on any failure. Uses the gated claims kernel.
import { readFileSync, existsSync } from 'node:fs';
import { verifySeal, judge } from '../src/claims.mjs';

let bad = 0;
const fail = (m) => { console.error('✗ ' + m); bad++; };
const ok = (m) => console.log('✓ ' + m);

// 1 · seal
if (!existsSync('SEAL.json')) fail('SEAL.json missing');
else {
  const seal = JSON.parse(readFileSync('SEAL.json', 'utf8'));
  if (verifySeal(seal)) ok(`seal verifies (${seal.digest.slice(0, 16)}…, ${seal.claims.length} claims)`);
  else fail('SEAL.json does not verify');

  // 2 · run verdicts match a fresh re-judge of the sealed bars
  if (existsSync('data/run.json')) {
    const run = JSON.parse(readFileSync('data/run.json', 'utf8'));
    if (run.sealDigest !== seal.digest) fail('run.json sealed against a different digest');
    const byId = Object.fromEntries(seal.claims.map((c) => [c.id, c]));
    for (const [id, v] of Object.entries(run.verdicts)) {
      const fresh = judge(byId[id], v.observed);
      if (fresh.pass !== v.pass) fail(`verdict ${id} pass=${v.pass} but re-judge says ${fresh.pass}`);
    }
    if (!bad) ok(`run verdicts re-judge identically (${Object.keys(run.verdicts).length})`);
  } else ok('no run yet (seal-only state)');
}

// 2b · round 2: SEAL2 verifies, its run re-judges identically, and the dataset hash matches the seal
if (existsSync('SEAL2.json')) {
  const seal2 = JSON.parse(readFileSync('SEAL2.json', 'utf8'));
  if (verifySeal(seal2)) ok(`SEAL2 verifies (${seal2.digest.slice(0, 16)}…, ${seal2.claims.length} claims)`);
  else fail('SEAL2.json does not verify');
  if (existsSync('data/run2.json')) {
    const run2 = JSON.parse(readFileSync('data/run2.json', 'utf8'));
    if (run2.sealDigest !== seal2.digest) fail('run2.json sealed against a different digest');
    if (run2.dataset && run2.dataset.hash !== seal2.datasetHash) fail('run2 dataset hash differs from the sealed set');
    const byId2 = Object.fromEntries(seal2.claims.map((c) => [c.id, c]));
    let bad2 = 0;
    for (const [id, v] of Object.entries(run2.verdicts)) { const fresh = judge(byId2[id], v.observed); if (fresh.pass !== v.pass) { fail(`round2 verdict ${id} pass=${v.pass} but re-judge says ${fresh.pass}`); bad2++; } }
    if (!bad2) ok(`round2 verdicts re-judge identically against the fresh sealed set (${Object.keys(run2.verdicts).length})`);
  } else ok('round 2 sealed; proof run pending');
}

// 2c · round 3: SEAL3 verifies, results re-judge identically, dataset hash matches
if (existsSync('SEAL3.json')) {
  const seal3 = JSON.parse(readFileSync('SEAL3.json', 'utf8'));
  if (verifySeal(seal3)) ok(`SEAL3 verifies (${seal3.digest.slice(0, 16)}…, ${seal3.claims.length} claims)`);
  else fail('SEAL3.json does not verify');
  if (existsSync('data/results3.json')) {
    const r3 = JSON.parse(readFileSync('data/results3.json', 'utf8'));
    if (r3.datasetHash && r3.datasetHash !== seal3.datasetHash) fail('round3 results dataset hash differs from the sealed set');
    const by = Object.fromEntries(seal3.claims.map((c) => [c.id, c]));
    const obs = { r1: r3.arms.trained3b, r2: r3.arms.trained3b - r3.arms.base3b, r3: r3.arms.base14b };
    let bad3 = 0;
    for (const [id, v] of Object.entries(r3.verdicts || {})) { const fresh = judge(by[id], obs[id]); if (fresh.pass !== v.pass) { fail(`round3 verdict ${id} pass=${v.pass} re-judge ${fresh.pass}`); bad3++; } }
    if (!bad3 && r3.verdicts) ok(`round3 verdicts re-judge identically (${Object.keys(r3.verdicts).length})`);
  } else ok('round 3 sealed; training run pending');
}

// 3 · gate record clean
if (existsSync('data/gates.json')) {
  const g = JSON.parse(readFileSync('data/gates.json', 'utf8'));
  const rows = Object.values(g.files || {});
  if (g.clean === true && rows.length && rows.every((f) => f.clean && f.killed === f.total)) ok(`gate clean (${g.killed}/${g.total} over ${rows.length} kernels)`);
  else fail('gate record not clean');
} else fail('data/gates.json missing');

process.exit(bad ? 1 : 0);
