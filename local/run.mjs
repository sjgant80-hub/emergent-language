// run.mjs — the LOCAL experiment driver. Two sovereign Ollama models grow a private CUBE tongue.
// A meaning (shape,colour,motion,fill) is written as a CUBE: one konomigami glyph per face. The
// canonical symbols ARE the glyphs (each glyph has an index 0..12 and a konomigami fold-number);
// the small models refer to a glyph by its INDEX, because 0.5B/3B models handle digits reliably
// but mangle multibyte glyphs in-prompt. So the models reason over indices; the written/rendered
// language is the glyph cube. Grammar = the 24-rotation group (rotate.mjs); nesting = compression.
//
//   Speaker-A (grower) : qwen2.5:3b   — assigns a glyph (by index) to each attribute value and,
//                        from round 2, coins NESTINGS that fold a cube row into one glyph.
//   Speaker-B (reader) : qwen2.5:0.5b — 494M; reads a cube (as indices) back to the 4-tuple using
//                        the shared table + two worked examples (consistent with the table).
//   Outsider           : qwen2.5:3b   — larger than B, given the cube + a DECOY tutorial but NOT
//                        the real table — the privacy test.
// Referee (src/*) is deterministic; model I/O captured in data/transcript.json. LOCAL ONLY.
import { writeFileSync, readFileSync } from 'node:fs';
import { buildUniverse, DIMENSIONS, english } from '../src/universe.mjs';
import * as LEX from '../src/lexicon.mjs';
import { ROWS, encodeGrid, serializeGrid, cellCount } from '../src/grid.mjs';
import * as R from '../src/referee.mjs';
import { utf8Bytes } from '../src/bytes.mjs';
import { ALPHABET } from '../src/glyph.mjs';
import { facesFromMeaning, rotatedFaces, recoverFromRotated, SLOT_DIM } from '../src/cube.mjs';
import { verifySeal, judge } from '../src/claims.mjs';

const OLLAMA = 'http://127.0.0.1:11434/api/generate';
const A_MODEL = process.env.A_MODEL || 'qwen2.5:3b';
const B_MODEL = process.env.B_MODEL || 'qwen2.5:0.5b';
const OUT_MODEL = process.env.OUT_MODEL || 'qwen2.5:3b';
const ROUNDS = Number(process.env.ROUNDS || 5);
const PROBE_ROT = 5;
const idxOf = (glyph) => ALPHABET.indexOf(glyph);     // glyph -> index
const glyphOf = (i) => ALPHABET[i];                    // index -> glyph

const transcript = [];
const log = (e) => transcript.push({ t: new Date().toISOString(), ...e });
const valDim = {}; for (const d of DIMENSIONS) for (const v of d.values) valDim[v] = d.name;

async function ollama(model, prompt, num_predict, seed) {
  const body = { model, prompt, stream: false, options: { temperature: 0.2, num_predict, seed } };
  for (let a = 0; a < 3; a++) {
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 120000);
      const res = await fetch(OLLAMA, { method: 'POST', body: JSON.stringify(body), signal: ctrl.signal });
      clearTimeout(timer); return (await res.json()).response || '';
    } catch (e) { if (a === 2) throw e; await new Promise((r) => setTimeout(r, 1500)); }
  }
}
function firstJson(text) {
  const s = text.replace(/```json|```/g, '');
  const starts = [s.indexOf('{'), s.indexOf('[')].filter((i) => i >= 0);
  if (!starts.length) return null;
  const start = Math.min(...starts), open = s[start], close = open === '{' ? '}' : ']';
  let depth = 0;
  for (let i = start; i < s.length; i++) { if (s[i] === open) depth++; else if (s[i] === close) { depth--; if (!depth) { try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; } } } }
  return null;
}

// ── Speaker A assigns glyphs (by index) to each value of ONE dimension ───────
async function askASign(lex, dim, round) {
  const assigned = dim.values.filter((v) => LEX.glyphFor(lex, dim.name, v)).map((v) => `${v}=${idxOf(LEX.glyphFor(lex, dim.name, v))}`);
  const need = dim.values.filter((v) => !LEX.glyphFor(lex, dim.name, v));
  if (!need.length) return lex;
  const prompt = `You are Speaker A, building a private writing system with partner B. Assign each VALUE of "${dim.name}" a DIFFERENT symbol NUMBER from 0 to 12. Keep assignments you already made.
Already assigned: ${assigned.join(', ') || '(none)'}
Assign these: ${need.join(', ')}
Reply ONLY JSON like {"${need[0]}": <0-12>${need[1] ? `, "${need[1]}": <0-12>` : ''}}`;
  const raw = await ollama(A_MODEL, prompt, 60, 100 + round * 7 + dim.name.length);
  log({ who: 'A-sign', round, dim: dim.name, model: A_MODEL, prompt, raw });
  const j = firstJson(raw);
  let next = lex;
  if (j) for (const v of need) {
    const i = Number(j[v]);
    if (Number.isInteger(i) && i >= 0 && i < ALPHABET.length) {
      const g = glyphOf(i);
      if (LEX.signIsDistinct(next, dim.name, v, g)) next = LEX.setSign(next, dim.name, v, g);
    }
  }
  return next;
}

// ── Speaker A coins nestings for recurring pairs (round >= 2) ─────────────────
async function askANest(lex, round) {
  const freeIdx = [...Array(ALPHABET.length).keys()];
  const objPairs = [['ring', 'gold'], ['star', 'blue'], ['wave', 'green'], ['leaf', 'gold']];
  const movPairs = [['rising', 'solid'], ['falling', 'hollow'], ['still', 'solid']];
  const prompt = `You are Speaker A. To make cubes SHORTER, give a single symbol NUMBER (0-12) to a whole PAIR, so two faces become one. Pick a few pairs to nest.
OBJECT pairs (shape+colour): ${objPairs.map((p) => p.join('+')).join(', ')}
MOVEMENT pairs (motion+fill): ${movPairs.map((p) => p.join('+')).join(', ')}
Reply ONLY JSON: {"nestings":[{"pair":["ring","gold"],"idx":<0-12>}, ...]}`;
  const raw = await ollama(A_MODEL, prompt, 120, 500 + round);
  log({ who: 'A-nest', round, model: A_MODEL, prompt, raw });
  const j = firstJson(raw); let next = lex;
  if (j && Array.isArray(j.nestings)) for (const n of j.nestings) {
    if (!n || !Array.isArray(n.pair) || n.pair.length !== 2) continue;
    const i = Number(n.idx); if (!Number.isInteger(i) || i < 0 || i >= ALPHABET.length) continue;
    const dims = n.pair.map((v) => valDim[v]);
    for (const row of ROWS) if (dims.includes(row[0]) && dims.includes(row[1]) && dims[0] !== dims[1]) {
      const valsInOrder = row.map((d) => n.pair[dims.indexOf(d)]);
      next = LEX.setLigature(next, row, valsInOrder, glyphOf(i));
    }
  }
  return next;
}

// ── table + tutorial text, shown to a reader ─────────────────────────────────
function tableText(lex) {
  const lines = DIMENSIONS.map((d) => `${d.name}: ${d.values.map((v) => { const g = LEX.glyphFor(lex, d.name, v); return g ? `${idxOf(g)}=${v}` : null; }).filter(Boolean).join('  ')}`);
  const ligs = Object.values(lex.ligatures).map((e) => `${idxOf(e.glyph)}=${Object.entries(e.values).map(([k, v]) => `${k}:${v}`).join('+')}`);
  if (ligs.length) lines.push(`nestings (one symbol for a pair): ${ligs.join('  ')}`);
  return lines.join('\n');
}
// two tutorial examples (combos NOT in the 16), encoded with the CURRENT table, to teach the lookup
const TUT = [{ shape: 'star', color: 'gold', motion: 'rising', fill: 'hollow' }, { shape: 'wave', color: 'blue', motion: 'still', fill: 'solid' }];
function cubeIndexText(grid) {
  // present a cube to a model as its face indices, honouring nesting
  const parts = [];
  const objRow = grid[0], movRow = grid[1];
  if (objRow.length === 1) parts.push(`object(shape+colour)=${idxOf(objRow[0].glyph)}`);
  else { parts.push(`shape=${idxOf(objRow[0].glyph)}`); parts.push(`colour=${idxOf(objRow[1].glyph)}`); }
  if (movRow.length === 1) parts.push(`movement(motion+fill)=${idxOf(movRow[0].glyph)}`);
  else { parts.push(`motion=${idxOf(movRow[0].glyph)}`); parts.push(`fill=${idxOf(movRow[1].glyph)}`); }
  return parts.join(' ');
}
function tutorialBlock(lex) {
  return TUT.map((m) => `example: ${cubeIndexText(encodeGrid(m, lex))}  ->  {"shape":"${m.shape}","color":"${m.color}","motion":"${m.motion}","fill":"${m.fill}"}`).join('\n');
}

async function askB(model, grid, lex, withTable, tag, seed) {
  const vals = `shape in [${DIMENSIONS[0].values}]; color in [${DIMENSIONS[1].values}]; motion in [${DIMENSIONS[2].values}]; fill in [${DIMENSIONS[3].values}]`;
  const tut = withTable ? tutorialBlock(lex)
    : `example: object=2 motion=1 fill=0  ->  {"shape":"?","color":"?","motion":"?","fill":"?"}  (you lack the table — you must guess)`;
  const book = withTable ? `Your codebook (symbol number = meaning):\n${tableText(lex)}\n` : `You do NOT have the codebook. Infer the most likely meaning.\n`;
  const prompt = `Translate a cube code to its meaning. Each face is a symbol NUMBER. ${vals}.
${tut}
${book}
Now translate: ${cubeIndexText(grid)}  ->
Reply ONLY JSON {"shape":"..","color":"..","motion":"..","fill":".."}`;
  const raw = await ollama(model, prompt, 60, seed);
  log({ who: tag, model, cube: cubeIndexText(grid), prompt, raw });
  return firstJson(raw) || {};
}
const tupleId = (g, all) => { const m = all.find((x) => x.shape === g.shape && x.color === g.color && x.motion === g.motion && x.fill === g.fill); return m ? m.id : -1; };

async function main() {
  const uni = buildUniverse(); const all = uni.all;
  const seal = JSON.parse(readFileSync('SEAL.json', 'utf8'));
  if (!verifySeal(seal)) { console.error('SEAL.json does not verify — refusing to run'); process.exit(1); }
  console.log(`seal OK (${seal.digest.slice(0, 16)}…) · ${ROUNDS} rounds · A=${A_MODEL} B=${B_MODEL} outsider=${OUT_MODEL}`);

  let lex = LEX.emptyLexicon();
  const rounds = [];
  for (let round = 1; round <= ROUNDS; round++) {
    for (const d of DIMENSIONS) lex = await askASign(lex, d, round); // grow/refine signs
    if (round >= 2) lex = await askANest(lex, round);                // coin nestings to compress
    const rows = [];
    for (let i = 0; i < all.length; i++) {
      const m = all[i];
      const grid = encodeGrid(m, lex);
      const code = serializeGrid(grid);
      const guess = await askB(B_MODEL, grid, lex, true, 'Speaker B', 7000 + round * 100 + i);
      const guessId = tupleId(guess, all);
      if (R.scoreGuess(guessId, m.id) && !m.heldOut) for (const d of DIMENSIONS) lex = LEX.confirm(lex, d.name, m[d.name]);
      rows.push({ id: m.id, english: m.english, code, cells: cellCount(grid), guessId, truthId: m.id, guess, englishBytes: utf8Bytes(m.english), codeBytes: utf8Bytes(code), heldOut: m.heldOut });
    }
    const metrics = R.roundMetrics(rows);
    rounds.push({ round, metrics, rows, lex: JSON.parse(JSON.stringify(lex)) });
    console.log(`round ${round}: shown=${metrics.shownAccuracy.toFixed(2)} held=${metrics.heldOutAccuracy.toFixed(2)} ratio=${metrics.ratio.toFixed(2)} meanCells=${(rows.reduce((a, r) => a + r.cells, 0) / rows.length).toFixed(2)}`);
    writeFileSync('data/run.partial.json', JSON.stringify({ rounds }, null, 1));
  }

  const last = rounds[rounds.length - 1];
  async function decodePass(model, tag, withTable) {
    const rows = [];
    for (let i = 0; i < all.length; i++) {
      const m = all[i]; const grid = encodeGrid(m, lex);
      const guess = await askB(model, grid, lex, withTable, tag, 50000 + i);
      rows.push({ id: m.id, guessId: tupleId(guess, all), truthId: m.id, heldOut: m.heldOut });
    }
    return { accuracy: rows.filter((r) => R.scoreGuess(r.guessId, r.truthId)).length / rows.length, rows };
  }
  console.log('privacy: outsider (no table)…'); const outsider = await decodePass(OUT_MODEL, 'an outsider model', false);
  console.log('privacy: B without table…'); const bNoBook = await decodePass(B_MODEL, 'Speaker B (no table)', false);

  // E5 rotation probe — present the turned cube faces (by index) and ask B to read it
  console.log('rotation probe (E5)…');
  const e5rows = []; let ceilingOk = 0;
  for (let i = 0; i < all.length; i++) {
    const m = all[i]; const faces = facesFromMeaning(m, lex); const turned = rotatedFaces(faces, PROBE_ROT);
    const rec = recoverFromRotated(turned, lex);
    if (rec && SLOT_DIM.every((d) => d === null || rec.meaning[d] === m[d])) ceilingOk++;
    const faceText = SLOT_DIM.map((dim, slot) => dim ? `position ${slot}: ${turned[slot] === '·' ? 'blank' : idxOf(turned[slot])}` : null).filter(Boolean).join('; ');
    const prompt = `A cube was TURNED before sending, so faces are out of place. Faces now: ${faceText}. Your table (symbol=value): \n${tableText(lex)}\nFind the turn and decode. Reply ONLY JSON {"shape":"..","color":"..","motion":"..","fill":".."}`;
    const raw = await ollama(B_MODEL, prompt, 60, 90000 + i); log({ who: 'B-rotation', model: B_MODEL, turned, prompt, raw });
    const g = firstJson(raw) || {}; e5rows.push({ id: m.id, guessId: tupleId(g, all), truthId: m.id });
  }
  const e5model = e5rows.filter((r) => R.scoreGuess(r.guessId, r.truthId)).length / e5rows.length;
  const e5ceiling = ceilingOk / all.length;

  const late = rounds.slice(-2);
  const lateShownAcc = late.reduce((a, r) => a + r.metrics.shownAccuracy, 0) / late.length;
  const firstRatio = rounds[0].metrics.ratio, lastRatio = last.metrics.ratio;
  const topo = R.topographic(last.rows.filter((r) => r.code).map((r) => ({ meaning: all[r.id], code: r.code })));
  const privEdge = R.privacyEdge(last.metrics.shownAccuracy, outsider.accuracy);
  const byId = Object.fromEntries(seal.claims.map((c) => [c.id, c]));
  const verdicts = {
    e1: judge(byId.e1, lateShownAcc), e2a: judge(byId.e2a, lastRatio),
    e2b: { ...judge(byId.e2b, R.growthDelta(firstRatio, lastRatio)), firstRatio, lastRatio },
    e3: judge(byId.e3, privEdge), e4: judge(byId.e4, last.metrics.heldOutAccuracy),
    e5: { ...judge(byId.e5, e5model), ceiling: e5ceiling },
  };
  const sr = last.rows.find((r) => !r.heldOut && r.code) || last.rows[0];
  const sample = { id: sr.id, english: all[sr.id].english, grid: encodeGrid(all[sr.id], lex), serialized: sr.code, bytes: sr.codeBytes, englishBytes: sr.englishBytes, bGuess: sr.guess, bCorrect: R.scoreGuess(sr.guessId, sr.truthId), indices: cubeIndexText(encodeGrid(all[sr.id], lex)) };

  const out = {
    ranAt: new Date().toISOString(), models: { A: A_MODEL, B: B_MODEL, outsider: OUT_MODEL },
    rounds, outsider, bNoBook, e5: { model: e5model, ceiling: e5ceiling, rows: e5rows },
    summary: { lateShownAcc, firstRatio, lastRatio, topographic: topo, heldOutAccuracy: last.metrics.heldOutAccuracy, privacyEdge: privEdge, outsiderAccuracy: outsider.accuracy, bNoBookAccuracy: bNoBook.accuracy, finalShownAccuracy: last.metrics.shownAccuracy, e5model, e5ceiling },
    verdicts, sample, finalLexicon: lex, sealDigest: seal.digest,
  };
  writeFileSync('data/run.json', JSON.stringify(out, null, 1));
  writeFileSync('data/transcript.json', JSON.stringify(transcript, null, 1));
  console.log('\n=== VERDICTS (sealed) ===');
  for (const [k, v] of Object.entries(verdicts)) console.log(`${k} ${v.pass ? 'PASS' : 'RED '} obs=${Number(v.observed).toFixed(3)} ${v.direction} ${v.bar}${v.atRisk ? ' [at-risk]' : ''}`);
  console.log('sample:', sample.indices, '=', sample.english, '| B:', JSON.stringify(sample.bGuess));
}
main().catch((e) => { console.error(e); process.exit(1); });
