// run.mjs — the LOCAL experiment driver. Two sovereign Ollama models grow a private CUBE tongue.
//   Speaker-A (grower)  : qwen2.5:3b   — each round assigns a konomigami glyph to each attribute
//                         value (the sign inventory) and, from round 2, may coin NESTINGS that
//                         collapse a cube row into one glyph (this is where compression grows).
//   Speaker-B (reader)  : qwen2.5:0.5b — 494M; reads each cube's faces back to a 4-tuple using the
//                         shared sign table only.
//   Outsider            : qwen2.5:3b   — larger than B, given the cubes but NOT the shared table.
// A message is a CUBE: 4 attribute-glyphs on its faces (grid.mjs = the 2-row face net). Grammar =
// the 24-rotation group (rotate.mjs); the E5 probe turns the cube and asks B to still read it.
// The referee (src/*) is deterministic; model outputs are captured verbatim in data/transcript.json.
// LOCAL ONLY — nothing leaves 127.0.0.1.
import { writeFileSync, readFileSync } from 'node:fs';
import { buildUniverse, DIMENSIONS, english } from '../src/universe.mjs';
import * as LEX from '../src/lexicon.mjs';
import { ROWS, encodeGrid, serializeGrid, cellCount } from '../src/grid.mjs';
import * as R from '../src/referee.mjs';
import { utf8Bytes } from '../src/bytes.mjs';
import { isWellFormed, glyphCount } from '../src/glyph.mjs';
import { facesFromMeaning, rotatedFaces, readFaces, recoverFromRotated, complete, SLOT_DIM } from '../src/cube.mjs';
import { verifySeal, judge } from '../src/claims.mjs';

const OLLAMA = 'http://127.0.0.1:11434/api/generate';
const A_MODEL = process.env.A_MODEL || 'qwen2.5:3b';
const B_MODEL = process.env.B_MODEL || 'qwen2.5:0.5b';
const OUT_MODEL = process.env.OUT_MODEL || 'qwen2.5:3b';
const ROUNDS = Number(process.env.ROUNDS || 5);
const ALPHABET = '● 〜 ┃ ♡ △ ◐ ◯ 火 水 空 雷 響 華';
const PROBE_ROT = 5; // the orientation used for the rotation (E5) probe

const transcript = [];
const log = (e) => transcript.push({ t: new Date().toISOString(), ...e });
const valDim = {}; // value -> dimension name
for (const d of DIMENSIONS) for (const v of d.values) valDim[v] = d.name;

async function ollama(model, prompt, num_predict, seed) {
  const body = { model, prompt, stream: false, options: { temperature: 0.4, num_predict, seed } };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 120000);
      const res = await fetch(OLLAMA, { method: 'POST', body: JSON.stringify(body), signal: ctrl.signal });
      clearTimeout(timer);
      return (await res.json()).response || '';
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

function firstJson(text) {
  const s = text.replace(/```json|```/g, '');
  const starts = [s.indexOf('{'), s.indexOf('[')].filter((i) => i >= 0);
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const open = s[start], close = open === '{' ? '}' : ']';
  let depth = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === open) depth++;
    else if (s[i] === close) { depth--; if (depth === 0) { try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; } } }
  }
  return null;
}

// ── Speaker A grows the sign inventory (+ nestings from round 2) ─────────────
async function askA(lex, round) {
  const dimText = DIMENSIONS.map((d) => `${d.name}: ${d.values.join(', ')}`).join('\n');
  const have = DIMENSIONS.map((d) => {
    const m = lex.signs[d.name] || {};
    return `${d.name}: ${d.values.map((v) => `${v}=${m[v] || '?'}`).join('  ')}`;
  }).join('\n');
  const nestAsk = round >= 2
    ? `\nYou MAY also coin NESTINGS to make cubes shorter: one glyph that stands for a whole common pair. Two kinds: an OBJECT nesting merges a (shape,color) pair; a MOVEMENT nesting merges a (motion,fill) pair. Add nestings for the pairs that recur, so the cube shrinks from 4 glyphs toward 2. Give each a fresh glyph not used as a value-sign.`
    : '';
  const prompt = `You are Speaker A, growing a private writing system with your partner B. Each meaning is written as a CUBE with four faces: shape, colour, motion, fill. You assign ONE glyph to each attribute VALUE. Use ONLY these glyphs: ${ALPHABET}
Rules: within one dimension every value needs a DIFFERENT glyph; the same glyph may be reused across different dimensions (the face position tells them apart); keep glyphs you already chose STABLE.
The dimensions and their values:
${dimText}
What you have assigned so far (? = still missing):
${have}${nestAsk}

Reply with ONLY JSON:
{"signs":[{"dim":"shape","value":"ring","glyph":"<one glyph>"}, ... one per value],"nestings":[{"values":["ring","gold"],"glyph":"<one glyph>"}]}`;
  const raw = await ollama(A_MODEL, prompt, 420, 100 + round);
  log({ who: 'A', round, model: A_MODEL, prompt, raw });
  const j = firstJson(raw);
  let next = lex;
  if (j && Array.isArray(j.signs)) {
    for (const s of j.signs) {
      const dim = s && s.dim, value = s && s.value, glyph = (s && typeof s.glyph === 'string') ? Array.from(s.glyph).find((c) => isWellFormed(c)) || '' : '';
      if (!DIMENSIONS.some((d) => d.name === dim && d.values.includes(value))) continue;
      if (glyphCount(glyph) === 1 && isWellFormed(glyph) && LEX.signIsDistinct(next, dim, value, glyph)) {
        next = LEX.setSign(next, dim, value, glyph);
      }
    }
  }
  if (j && Array.isArray(j.nestings)) {
    for (const n of j.nestings) {
      if (!n || !Array.isArray(n.values) || n.values.length !== 2) continue;
      const g = typeof n.glyph === 'string' ? Array.from(n.glyph).find((c) => isWellFormed(c)) || '' : '';
      if (glyphCount(g) !== 1) continue;
      const dims = n.values.map((v) => valDim[v]);
      // must be exactly an object row (shape,color) or movement row (motion,fill), in ROWS order
      for (const row of ROWS) {
        if (dims.includes(row[0]) && dims.includes(row[1]) && dims[0] !== dims[1]) {
          const valsInOrder = row.map((dim) => n.values[dims.indexOf(dim)]);
          next = LEX.setLigature(next, row, valsInOrder, g);
        }
      }
    }
  }
  return next;
}

// ── render a cube message for a reader (faces labelled by dimension) ─────────
function renderCube(grid) {
  const lines = [];
  for (let k = 0; k < grid.length; k++) {
    const row = grid[k];
    if (row.length === 1 && row[0].ligature) {
      lines.push(`  ${row[0].dims.join('+')} face: ${row[0].glyph || '·'}  (one nested glyph for the pair)`);
    } else {
      for (const cell of row) lines.push(`  ${cell.dims[0]} face: ${cell.glyph || '·'}`);
    }
  }
  return lines.join('\n');
}

async function askReader(model, cubeText, notebook, tag, seed) {
  const vals = DIMENSIONS.map((d) => `${d.name} is one of: ${d.values.join(', ')}`).join('\n');
  const book = notebook ? `\nYour shared sign table:\n${notebook}\n` : '\n(You have NO sign table — read from the glyphs alone.)\n';
  const prompt = `You are ${tag}. Read this CUBE message written by your partner. Each face carries one attribute glyph:
${cubeText}
${book}
${vals}
Decode the cube to its meaning. Reply with ONLY JSON: {"shape":"..","color":"..","motion":"..","fill":".."}`;
  const raw = await ollama(model, prompt, 40, seed);
  log({ who: tag, model, cubeText, prompt, raw });
  const j = firstJson(raw);
  return j || {};
}

function tupleId(guess, all) {
  const m = all.find((x) => x.shape === guess.shape && x.color === guess.color && x.motion === guess.motion && x.fill === guess.fill);
  return m ? m.id : -1;
}

async function main() {
  const uni = buildUniverse();
  const all = uni.all;
  const seal = JSON.parse(readFileSync('SEAL.json', 'utf8'));
  if (!verifySeal(seal)) { console.error('SEAL.json does not verify — refusing to run'); process.exit(1); }
  console.log(`seal OK (${seal.digest.slice(0, 16)}…) · ${ROUNDS} rounds · A=${A_MODEL} B=${B_MODEL} outsider=${OUT_MODEL}`);

  let lex = LEX.emptyLexicon();
  const rounds = [];
  for (let round = 1; round <= ROUNDS; round++) {
    lex = await askA(lex, round);
    const notebook = LEX.serializeForB(lex, DIMENSIONS);
    const rows = [];
    for (let i = 0; i < all.length; i++) {
      const m = all[i];
      const grid = encodeGrid(m, lex);
      const code = serializeGrid(grid);
      const cubeText = renderCube(grid);
      const guess = await askReader(B_MODEL, cubeText, notebook, 'Speaker B', 7000 + round * 100 + i);
      const guessId = tupleId(guess, all);
      if (R.scoreGuess(guessId, m.id) && !m.heldOut) {
        for (const d of DIMENSIONS) lex = LEX.confirm(lex, d.name, m[d.name]);
      }
      rows.push({ id: m.id, english: m.english, code, cells: cellCount(grid), guessId, truthId: m.id, guess, englishBytes: utf8Bytes(m.english), codeBytes: utf8Bytes(code), heldOut: m.heldOut });
    }
    const metrics = R.roundMetrics(rows);
    rounds.push({ round, metrics, rows, lex: JSON.parse(JSON.stringify(lex)) });
    console.log(`round ${round}: shown=${metrics.shownAccuracy.toFixed(2)} held=${metrics.heldOutAccuracy.toFixed(2)} ratio=${metrics.ratio.toFixed(2)} meanCells=${(rows.reduce((a, r) => a + r.cells, 0) / rows.length).toFixed(2)}`);
    writeFileSync('data/run.partial.json', JSON.stringify({ rounds }, null, 1));
  }

  const last = rounds[rounds.length - 1];
  const notebook = LEX.serializeForB(lex, DIMENSIONS);

  // ── privacy passes on the final-round cubes ────────────────────────────────
  async function decodePass(model, tag, withBook) {
    const rows = [];
    for (let i = 0; i < all.length; i++) {
      const m = all[i];
      const grid = encodeGrid(m, lex);
      const guess = await askReader(model, renderCube(grid), withBook ? notebook : null, tag, 50000 + i);
      rows.push({ id: m.id, guessId: tupleId(guess, all), truthId: m.id, heldOut: m.heldOut });
    }
    const correct = rows.filter((r) => R.scoreGuess(r.guessId, r.truthId)).length;
    return { accuracy: correct / rows.length, rows };
  }
  console.log('privacy: outsider (no book)…');
  const outsider = await decodePass(OUT_MODEL, 'an outsider model', false);
  console.log('privacy: B without book…');
  const bNoBook = await decodePass(B_MODEL, 'Speaker B (no book)', false);

  // ── E5: rotation probe — turn the cube, can B still read it? (ceiling = kernel) ──
  console.log('rotation probe (E5)…');
  const e5rows = [];
  let ceilingOk = 0;
  for (let i = 0; i < all.length; i++) {
    const m = all[i];
    const faces = facesFromMeaning(m, lex);
    const turned = rotatedFaces(faces, PROBE_ROT);
    const rec = recoverFromRotated(turned, lex);
    if (rec && rec.meaning.shape === m.shape && rec.meaning.color === m.color && rec.meaning.motion === m.motion && rec.meaning.fill === m.fill) ceilingOk++;
    const faceText = SLOT_DIM.map((dim, slot) => dim ? `  position ${slot} (${FACE_LABEL[slot]}): ${turned[slot]}` : null).filter(Boolean).join('\n');
    const prompt = `You are Speaker B. This cube was TURNED before sending, so the glyphs are not in their usual faces. The faces now read:\n${faceText}\nYour sign table:\n${notebook}\nFind the turn and decode. Reply ONLY JSON {"shape":"..","color":"..","motion":"..","fill":".."}`;
    const raw = await ollama(B_MODEL, prompt, 40, 90000 + i);
    log({ who: 'B-rotation', model: B_MODEL, turned, prompt, raw });
    const guess = firstJson(raw) || {};
    e5rows.push({ id: m.id, guessId: tupleId(guess, all), truthId: m.id });
  }
  const e5model = e5rows.filter((r) => R.scoreGuess(r.guessId, r.truthId)).length / e5rows.length;
  const e5ceiling = ceilingOk / all.length;

  // ── judge the sealed bars ──────────────────────────────────────────────────
  const shownLate = rounds.slice(-2);
  const lateShownAcc = shownLate.reduce((a, r) => a + r.metrics.shownAccuracy, 0) / shownLate.length;
  const firstRatio = rounds[0].metrics.ratio, lastRatio = last.metrics.ratio;
  const topo = R.topographic(last.rows.filter((r) => r.code).map((r) => ({ meaning: all[r.id], code: r.code })));
  const heldAcc = last.metrics.heldOutAccuracy;
  const privEdge = R.privacyEdge(last.metrics.shownAccuracy, outsider.accuracy);
  const byId = Object.fromEntries(seal.claims.map((c) => [c.id, c]));
  const verdicts = {
    e1: judge(byId.e1, lateShownAcc),
    e2a: judge(byId.e2a, lastRatio),
    e2b: { ...judge(byId.e2b, R.growthDelta(firstRatio, lastRatio)), firstRatio, lastRatio },
    e3: judge(byId.e3, privEdge),
    e4: judge(byId.e4, heldAcc),
    e5: { ...judge(byId.e5, e5model), ceiling: e5ceiling },
  };

  // a real sample line of the tongue
  const sr = last.rows.find((r) => !r.heldOut && r.code) || last.rows[0];
  const sampleGrid = encodeGrid(all[sr.id], lex);
  const sample = { id: sr.id, english: all[sr.id].english, grid: sampleGrid, serialized: sr.code, bytes: sr.codeBytes, englishBytes: sr.englishBytes, bGuess: sr.guess, bCorrect: R.scoreGuess(sr.guessId, sr.truthId) };

  const out = {
    ranAt: new Date().toISOString(), models: { A: A_MODEL, B: B_MODEL, outsider: OUT_MODEL },
    rounds, outsider, bNoBook, e5: { model: e5model, ceiling: e5ceiling, rows: e5rows },
    summary: { lateShownAcc, firstRatio, lastRatio, topographic: topo, heldOutAccuracy: heldAcc, privacyEdge: privEdge, outsiderAccuracy: outsider.accuracy, bNoBookAccuracy: bNoBook.accuracy, finalShownAccuracy: last.metrics.shownAccuracy, e5model, e5ceiling },
    verdicts, sample, finalLexicon: lex, sealDigest: seal.digest,
  };
  writeFileSync('data/run.json', JSON.stringify(out, null, 1));
  writeFileSync('data/transcript.json', JSON.stringify(transcript, null, 1));
  console.log('\n=== VERDICTS (sealed) ===');
  for (const [k, v] of Object.entries(verdicts)) console.log(`${k} ${v.pass ? 'PASS' : 'RED '} ${v.measure} obs=${Number(v.observed).toFixed(3)} ${v.direction} ${v.bar}${v.atRisk ? ' [at-risk]' : ''}`);
  console.log('sample:', sample.serialized.replace(/\n/g, ' / '), '=', sample.english, '| B read:', JSON.stringify(sample.bGuess));
}
const FACE_LABEL = ['U', 'D', 'F', 'B', 'R', 'L'];
main().catch((e) => { console.error(e); process.exit(1); });
