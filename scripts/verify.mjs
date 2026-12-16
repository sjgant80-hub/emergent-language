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

// 3 · gate record clean
if (existsSync('data/gates.json')) {
  const g = JSON.parse(readFileSync('data/gates.json', 'utf8'));
  const rows = Object.values(g.files || {});
  if (g.clean === true && rows.length && rows.every((f) => f.clean && f.killed === f.total)) ok(`gate clean (${g.killed}/${g.total} over ${rows.length} kernels)`);
  else fail('gate record not clean');
} else fail('data/gates.json missing');

process.exit(bad ? 1 : 0);
