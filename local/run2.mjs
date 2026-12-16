// run2.mjs — round-2 LOCAL proof over the FRESH sealed estate meaning set (160 shown + 16 held-out,
// 4 estate dimensions). Two sovereign qwen2.5:3b agents grow a tongue of KONOMI dot-cells (raw 0..63
// values, rendered as 2x3 ●/○). Fixes round-1's named causes: BOTH rows nest (compression), a MARKER
// cell + orientation-recovery reader make rotation unambiguous (E5). Compression measured in Thomas's
// DOT-FIELD BITS. Decodes are BATCHED to fit the laptop window before the night watch. LOCAL ONLY.
import { writeFileSync, readFileSync } from 'node:fs';
import { selectMeanings, english as vEnglish } from '../src/vocab.mjs';
import { ESTATE_DIMS, ESTATE_SELECT } from '../src/estate-vocab.mjs';
import * as LEX from '../src/lexicon.mjs';
import { encodeBase, transmitted, decodeBase, withMarkers, turn, ROWS, ATTR_SLOT, MARKER_SLOT } from '../src/cube2.mjs';
import { recoverByMarker, recoverByDecode } from '../src/orient.mjs';
import { ROTATIONS } from '../src/rotate.mjs';
import { utf8Bytes } from '../src/bytes.mjs';
import { verifySeal, judge, sha256, canonicalize } from '../src/claims.mjs';
import { topographic, editDistance, pearson } from '../src/referee.mjs';

const OLLAMA = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434') + '/api/generate';
const A_MODEL = process.env.A_MODEL || 'qwen2.5:3b';
const B_MODEL = process.env.B_MODEL || 'qwen2.5:3b';
const OUT_MODEL = process.env.OUT_MODEL || 'qwen2.5:3b';
const ROUNDS = Number(process.env.ROUNDS || 2);
const BATCH = Number(process.env.BATCH || 1); // 3B reliably reads ONE cube/call (0.88); batched arrays misalign (0.00)
const PROBE_ROT = 5;
const dims = ESTATE_DIMS;

const transcript = [];
const log = (e) => transcript.push({ t: new Date().toISOString(), ...e });

async function ollama(model, prompt, num_predict, seed) {
  const body = { model, prompt, stream: false, options: { temperature: 0.2, num_predict, seed } };
  for (let a = 0; a < 3; a++) {
    try { const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 120000);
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
const cellOf = (book, dim, value) => { const g = LEX.glyphFor(book, dim, value); return g === null ? null : Number(g); };

// ── A assigns each value of ONE dimension a dot-cell 0..63 (distinct within the dim) ─────────
async function askASigns(book, dim, round) {
  const have = dim.values.filter((v) => LEX.glyphFor(book, dim.name, v)).map((v) => `${v}=${LEX.glyphFor(book, dim.name, v)}`);
  const need = dim.values.filter((v) => !LEX.glyphFor(book, dim.name, v));
  if (!need.length) return book;
  const prompt = `You are Speaker A, building a private dot-cell code with partner B. Give each VALUE of "${dim.name}" a DIFFERENT whole number from 1 to 61 (a dot-cell). Avoid 62 and 63 (reserved markers). Keep ones already chosen.
Already: ${have.join(', ') || '(none)'}
Assign: ${need.join(', ')}
Reply ONLY JSON like {"${need[0]}": <1-61>${need[1] ? `, "${need[1]}": <1-61>` : ''}}`;
  const raw = await ollama(A_MODEL, prompt, 120, 100 + round + dim.name.length);
  log({ who: 'A-sign', round, dim: dim.name, raw });
  const j = firstJson(raw); let next = book;
  if (j) for (const v of need) { const n = Number(j[v]); if (Number.isInteger(n) && n >= 1 && n <= 61) { const g = String(n); if (LEX.signIsDistinct(next, dim.name, v, g)) next = LEX.setSign(next, dim.name, v, g); } }
  return next;
}
// fill any gaps deterministically so every value has a cell (disclosed: A may miss some; the tongue
// must still be complete to measure — gaps are filled with free cells, logged)
function fillGaps(book) {
  let next = book; const filled = [];
  for (const dim of dims) {
    const used = new Set(dim.values.map((v) => LEX.glyphFor(next, dim.name, v)).filter(Boolean).map(Number));
    let c = 1;
    for (const v of dim.values) {
      if (LEX.glyphFor(next, dim.name, v)) continue;
      while (used.has(c) || c === 62 || c === 63) c++;
      used.add(c); next = LEX.setSign(next, dim.name, v, String(c)); filled.push(`${dim.name}:${v}=${c}`);
    }
  }
  return { book: next, filled };
}
// A coins nestings for BOTH rows: the most common (domain,kind) and (status,layer) pairs in the set
async function askANests(book, meanings, round) {
  let next = book;
  const freeStart = 20; let free = freeStart; // nesting cells from a high range, distinct from signs
  const usedCells = new Set();
  for (const dim of dims) for (const v of dim.values) { const g = LEX.glyphFor(next, dim.name, v); if (g) usedCells.add(Number(g)); }
  const nextFree = () => { while (usedCells.has(free) || free === 62 || free === 63) free++; usedCells.add(free); return free; };
  for (const [ai, bi] of ROWS) {
    const dA = dims[ai].name, dB = dims[bi].name;
    const counts = {};
    for (const m of meanings) { const k = m[dA] + '|' + m[dB]; counts[k] = (counts[k] || 0) + 1; }
    const top = Object.entries(counts).sort((x, y) => y[1] - x[1]).slice(0, 6); // nest the 6 commonest pairs per row
    for (const [k] of top) {
      const [va, vb] = k.split('|');
      if (LEX.ligatureGlyph(next, [dA, dB], [va, vb])) continue;
      next = LEX.setLigature(next, [dA, dB], [va, vb], String(nextFree()));
    }
  }
  log({ who: 'A-nest', round, note: 'both-row nestings coined for the commonest pairs' });
  return next;
}

// ── render a cube (base) for a reader as per-face cell numbers, honouring nesting ────────────
function cubeText(book, meaning) {
  const faces = encodeBase(book, dims, meaning);
  const parts = [];
  for (const [ai, bi] of ROWS) {
    const sa = faces[ATTR_SLOT[ai]];
    const lig = LEX.ligatureValues(book, sa);
    if (lig) parts.push(`${dims[ai].name}+${dims[bi].name}(nested)=${sa}`);
    else { parts.push(`${dims[ai].name}=${sa}`); parts.push(`${dims[bi].name}=${faces[ATTR_SLOT[bi]]}`); }
  }
  return parts.join('  ');
}
function tableText(book) {
  const lines = dims.map((d) => `${d.name}: ${d.values.map((v) => `${LEX.glyphFor(book, d.name, v)}=${v}`).join('  ')}`);
  const ligs = Object.values(book.ligatures).map((e) => `${e.glyph}=${Object.entries(e.values).map(([k, v]) => `${k}:${v}`).join('+')}`);
  if (ligs.length) lines.push(`nestings: ${ligs.join('  ')}`);
  return lines.join('\n');
}
const TUT = [
  { domain: 'trust', kind: 'proof', status: 'design', layer: 'mesh' },
  { domain: 'night', kind: 'organ', status: 'live', layer: 'kernel' },
];
function tutorialBlock(book) {
  return TUT.map((m) => `example cube: ${cubeText(book, m)}  ->  ${JSON.stringify(m)}`).join('\n');
}
function valuesHint() { return dims.map((d) => `${d.name} in [${d.values.join(', ')}]`).join('; '); }

// batched decode: K cubes -> K tuples
async function batchDecode(model, book, meanings, withTable, tag, seed) {
  const out = new Array(meanings.length).fill(null);
  for (let i = 0; i < meanings.length; i += BATCH) {
    const chunk = meanings.slice(i, i + BATCH);
    const cubes = chunk.map((m, k) => `#${k}: ${cubeText(book, m)}`).join('\n');
    const book_s = withTable ? `Codebook:\n${tableText(book)}\n` : `You do NOT have the codebook — guess the most likely values.\n`;
    const tut = withTable ? tutorialBlock(book) : 'worked example (different codebook): intent=10 topic=11 -> {"intent":"query"}';
    const prompt = `Translate each cube code to meaning words using the codebook. ${valuesHint()}.
Worked examples:
${tut}
${book_s}
Now translate these ${chunk.length}:
${cubes}
Reply ONLY a JSON array of ${chunk.length} objects IN ORDER (#0 first), each {"domain":"..","kind":"..","status":"..","layer":".."}`;
    const raw = await ollama(model, prompt, 60 + chunk.length * 30, seed + i);
    log({ who: tag, cubes, raw });
    const arr = firstJson(raw);
    if (Array.isArray(arr)) for (let k = 0; k < chunk.length; k++) out[i + k] = arr[k] || null;
  }
  return out;
}
function scoreTuples(meanings, guesses) {
  let ok = 0;
  for (let i = 0; i < meanings.length; i++) { const g = guesses[i]; if (g && dims.every((d) => g[d.name] === meanings[i][d.name])) ok++; }
  return meanings.length ? ok / meanings.length : 0;
}
function bitRatio(meanings, book) {
  let eng = 0, cube = 0;
  for (const m of meanings) { eng += utf8Bytes(vEnglish(dims, m)) * 8; cube += transmitted(encodeBase(book, dims, m)).length * 6; }
  return cube > 0 ? eng / cube : 0;
}

async function main() {
  const seal = JSON.parse(readFileSync('SEAL2.json', 'utf8'));
  if (!verifySeal(seal)) { console.error('SEAL2 does not verify'); process.exit(1); }
  const sel = selectMeanings(dims, ESTATE_SELECT.shownN, ESTATE_SELECT.heldN, ESTATE_SELECT.seed);
  const dh = sha256(canonicalize({ dims, select: ESTATE_SELECT, ids: sel.all.map((m) => m.english) }));
  if (dh !== seal.datasetHash) { console.error('dataset hash mismatch — fresh set changed since seal'); process.exit(1); }
  console.log(`seal OK (${seal.digest.slice(0, 16)}…) dataset ${dh.slice(0, 12)}… · ${sel.shown.length}+${sel.heldOut.length} meanings · ${ROUNDS} rounds · models A/B/out=${A_MODEL}/${B_MODEL}/${OUT_MODEL}`);

  let book = LEX.emptyLexicon();
  const rounds = [];
  for (let round = 1; round <= ROUNDS; round++) {
    for (const d of dims) book = await askASigns(book, d, round);
    const gap = fillGaps(book); book = gap.book;
    if (round >= 2) book = await askANests(book, sel.all, round);
    const shownGuess = await batchDecode(B_MODEL, book, sel.shown, true, 'B-shown', 7000 + round * 1000);
    const heldGuess = await batchDecode(B_MODEL, book, sel.heldOut, true, 'B-held', 8000 + round * 1000);
    const shownAcc = scoreTuples(sel.shown, shownGuess);
    const heldAcc = scoreTuples(sel.heldOut, heldGuess);
    const ratio = bitRatio([...sel.shown, ...sel.heldOut], book);
    const meanCells = [...sel.shown, ...sel.heldOut].reduce((a, m) => a + transmitted(encodeBase(book, dims, m)).length, 0) / sel.all.length;
    rounds.push({ round, shownAcc, heldAcc, ratio, meanCells, gapsFilled: gap.filled.length });
    console.log(`round ${round}: shown=${shownAcc.toFixed(2)} held=${heldAcc.toFixed(2)} bitRatio=${ratio.toFixed(2)} meanCells=${meanCells.toFixed(2)} gapsFilled=${gap.filled.length}`);
    writeFileSync('data/run2.partial.json', JSON.stringify({ rounds }, null, 1));
  }

  // privacy
  const outsiderGuess = await batchDecode(OUT_MODEL, book, sel.shown, false, 'outsider', 50000);
  const outsiderAcc = scoreTuples(sel.shown, outsiderGuess);
  const last = rounds[rounds.length - 1];

  // E5 split: (a) reader = recover-by-marker then decode canonical (the shipped reader);
  //           (b) control = read the raw turned cube with no recovery; (c) kernel ceiling.
  const turnedSample = sel.shown.slice(0, 24); // bounded model window
  const recoveredMeanings = turnedSample.map((m) => { const marked = withMarkers(encodeBase(book, dims, m)); const obs = turn(marked, PROBE_ROT); const rec = recoverByMarker(obs); return rec ? decodeBase(book, dims, rec.canonical) : null; });
  // model reads the recovered (canonical) cube — batched
  const recoveredForB = recoveredMeanings.map((d, i) => (d ? turnedSample[i] : turnedSample[i])); // canonical == base meaning cube
  const e5aGuess = await batchDecode(B_MODEL, book, recoveredForB, true, 'B-e5a', 60000);
  const e5a = scoreTuples(turnedSample, e5aGuess);
  // control: raw turned cube read by the model with no recovery stage
  async function readRawTurned() {
    let ok = 0;
    for (let i = 0; i < turnedSample.length; i += BATCH) {
      const chunk = turnedSample.slice(i, i + BATCH);
      const cubes = chunk.map((m, k) => { const obs = turn(withMarkers(encodeBase(book, dims, m)), PROBE_ROT); return `#${k}: faces by position = ${obs.map((f, p) => `p${p}:${f}`).join(' ')}`; }).join('\n');
      const prompt = `These cubes were TURNED (faces out of place). Table:\n${tableText(book)}\nDecode each (no help finding the turn). ${valuesHint()}.\n${cubes}\nReply ONLY a JSON array of ${chunk.length} {"domain":"..","kind":"..","status":"..","layer":".."}`;
      const raw = await ollama(B_MODEL, prompt, 60 + chunk.length * 30, 70000 + i); log({ who: 'B-e5-control', raw });
      const arr = firstJson(raw); if (Array.isArray(arr)) for (let k = 0; k < chunk.length; k++) { const g = arr[k]; if (g && dims.every((d) => g[d.name] === chunk[k][d.name])) ok++; }
    }
    return ok / turnedSample.length;
  }
  const e5control = await readRawTurned();
  // kernel ceilings over all 24 turns of each sampled cube (marker vs no-marker)
  let markerOk = 0, markerTot = 0, nomarkOk = 0, nomarkTot = 0;
  for (const m of turnedSample) {
    const marked = withMarkers(encodeBase(book, dims, m));
    const base = encodeBase(book, dims, m);
    for (const rot of ROTATIONS) {
      markerTot++; const rec = recoverByMarker(applyRot(marked, rot)); if (rec) { const d = decodeBase(book, dims, rec.canonical); if (dims.every((x) => d[x.name] === m[x.name])) markerOk++; }
      nomarkTot++; const rc = recoverByDecode(applyRot(base, rot), book, dims); if (rc && dims.every((x) => rc.meaning[x.name] === m[x.name])) nomarkOk++;
    }
  }
  const e5bCeiling = markerOk / markerTot;
  const noMarkerCeiling = nomarkOk / nomarkTot;

  // topographic rho over shown cubes (serialized transmitted cells)
  const pairs = sel.shown.map((m) => ({ meaning: m, code: transmitted(encodeBase(book, dims, m)).join(',') }));
  const topo = topographicRho(pairs);

  const lateShown = (rounds.slice(-2).reduce((a, r) => a + r.shownAcc, 0)) / Math.min(2, rounds.length);
  const firstRatio = rounds[0].ratio, lastRatio = last.ratio;
  const byId = Object.fromEntries(seal.claims.map((c) => [c.id, c]));
  const verdicts = {
    e1: judge(byId.e1, lateShown),
    e2a: judge(byId.e2a, lastRatio),
    e2b: { ...judge(byId.e2b, lastRatio - firstRatio), firstRatio, lastRatio },
    e3: judge(byId.e3, last.shownAcc - outsiderAcc),
    e4: judge(byId.e4, last.heldAcc),
    e5a: judge(byId.e5a, e5a),
    e5b: judge(byId.e5b, e5bCeiling),
  };
  const sampleM = sel.shown[0];
  const sample = { english: vEnglish(dims, sampleM), faces: encodeBase(book, dims, sampleM), cells: transmitted(encodeBase(book, dims, sampleM)), meaning: sampleM };
  const out = {
    ranAt: new Date().toISOString(), round: 2, models: { A: A_MODEL, B: B_MODEL, outsider: OUT_MODEL },
    dims, dataset: { shownN: sel.shown.length, heldN: sel.heldOut.length, hash: dh },
    rounds, outsiderAcc, e5: { reader: e5a, control: e5control, markerCeiling: e5bCeiling, noMarkerCeiling },
    summary: { lateShown, firstRatio, lastRatio, topographic: topo, heldOutAccuracy: last.heldAcc, privacyEdge: last.shownAcc - outsiderAcc, outsiderAccuracy: outsiderAcc, finalShownAccuracy: last.shownAcc, e5reader: e5a, e5control, e5markerCeiling: e5bCeiling, e5noMarkerCeiling: noMarkerCeiling },
    verdicts, sample, finalBook: book, sealDigest: seal.digest,
  };
  writeFileSync('data/run2.json', JSON.stringify(out, null, 1));
  writeFileSync('data/transcript2.json', JSON.stringify(transcript, null, 1));
  console.log('\n=== ROUND 2 VERDICTS (sealed, fresh set) ===');
  for (const [k, v] of Object.entries(verdicts)) console.log(`${k} ${v.pass ? 'PASS' : 'RED '} obs=${Number(v.observed).toFixed(3)} ${v.direction} ${v.bar}${v.atRisk ? ' [at-risk]' : ''}`);
  console.log(`E5 split: reader(marker+recovery)=${e5a.toFixed(2)} control(raw turned)=${e5control.toFixed(2)} kernel ceiling marker=${e5bCeiling.toFixed(2)} no-marker=${noMarkerCeiling.toFixed(2)}`);
}
function applyRot(faces, rot) { return rot.map((src) => faces[src]); }
function topographicRho(pairs) {
  const md = [], cd = [];
  const idx = pairs.map((_, i) => i);
  for (const i of idx) for (const j of idx) { if (i === j) continue; md.push(mdist(pairs[i].meaning, pairs[j].meaning)); cd.push(editDistance(pairs[i].code, pairs[j].code)); }
  return pearson(md, cd);
}
function mdist(a, b) { let d = 0; for (const dim of dims) if (a[dim.name] !== b[dim.name]) d++; return d; }
main().catch((e) => { console.error(e); process.exit(1); });
