// gates.mjs — run the witness mutation gate on every pure kernel and record data/gates.json.
//   node scripts/gates.mjs --witness <path to witness.mjs> [--check] [--only <file>]
// --check (CI): every gate must be CLEAN and match the committed counts, or exit 1.
// The vendored konomigami is NOT gated here — it is pinned by SHA-256 and gated upstream.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const GATED = [
  ['src/glyph.mjs', ['test/glyph.test.mjs']],
  ['src/bytes.mjs', ['test/bytes.test.mjs']],
  ['src/universe.mjs', ['test/universe.test.mjs']],
  ['src/lexicon.mjs', ['test/lexicon.test.mjs']],
  ['src/grid.mjs', ['test/grid.test.mjs']],
  ['src/rotate.mjs', ['test/rotate.test.mjs']],
  ['src/cube.mjs', ['test/cube.test.mjs']],
  ['src/dotcell.mjs', ['test/dotcell.test.mjs']],
  ['src/vocab.mjs', ['test/vocab.test.mjs']],
  ['src/cube2.mjs', ['test/cube2.test.mjs']],
  ['src/orient.mjs', ['test/orient.test.mjs']],
  ['src/referee.mjs', ['test/referee.test.mjs']],
  ['src/claims.mjs', ['test/claims.test.mjs']],
  ['page/tongue.mjs', ['test/tongue.test.mjs']],
];
export const NOTHING_TO_MUTATE = {
  'vendor/konomigami/**': "Thomas Frumkin's konomigami fold algebra, vendored byte for byte (pinned in vendor/konomigami/SOURCE.json); gated upstream in konomigami-lib",
};

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const witness = opt('--witness'), only = opt('--only'), checkMode = args.includes('--check');
if (args.includes('--list')) { console.log(JSON.stringify(GATED.map(([f]) => f))); process.exit(0); }
if (!witness || !existsSync(witness)) { console.error('usage: node scripts/gates.mjs --witness <witness.mjs> [--check] [--only <file>]'); process.exit(2); }

const committed = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : { files: {} };
const files = Object.fromEntries(Object.entries(committed.files || {}).filter(([f]) => GATED.some(([g]) => g === f)));
let bad = 0;
for (const [file, tests] of GATED) {
  if (only && only !== file) continue;
  const r = spawnSync(process.execPath, [witness, 'mutate', file, '--cap', '100000', '--timeout', '120000', '--test', 'node', '--test', ...tests], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const out = r.stdout || '';
  let j = null;
  try { j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { j = null; }
  const got = j ? { total: j.total, killed: j.killed, ignored: (j.ignored || []).length, clean: j.clean === true } : { total: 0, killed: 0, ignored: 0, clean: false };
  const was = committed.files && committed.files[file];
  const drift = checkMode && (!was || was.total !== got.total || was.killed !== got.killed || (was.ignored || 0) !== got.ignored);
  if (!got.clean || drift) bad++;
  console.log(`${got.clean ? 'CLEAN' : 'NOT CLEAN'} ${got.killed}/${got.total}  ${file}${drift ? '  (differs from data/gates.json)' : ''}`);
  if (j && !got.clean) for (const s of j.survived || []) console.log('  survivor: ' + JSON.stringify(s).slice(0, 220));
  files[file] = got;
}
if (!checkMode) {
  const total = Object.values(files).reduce((a, f) => a + f.total, 0), killed = Object.values(files).reduce((a, f) => a + f.killed, 0);
  writeFileSync('data/gates.json', JSON.stringify({ witness: 'v0.6', total, killed, clean: Object.values(files).every((f) => f.clean), files, nothingToMutate: NOTHING_TO_MUTATE }, null, 1) + '\n');
}
process.exit(bad ? 1 : 0);
