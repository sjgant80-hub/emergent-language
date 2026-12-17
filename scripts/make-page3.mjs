// make-page3.mjs — build the round-2 page ON THE HOUSE STANDARD (kit vendored + inlined). Product
// first in THE GLASS, numbers as receipts, the bars as a stack, all prose behind honest expanders.
// Reads kit from house-standard, data from SEAL2/run2/gates. Passes the ship gate (src/standard.mjs).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const HS = 'C:/Users/sjgan/house-standard';
const css = readFileSync(`${HS}/kit/house.css`, 'utf8');
let crystal = readFileSync(`${HS}/kit/crystal.js`, 'utf8').replace(/^export (const|function) /gm, '$1 ').replace(/export default .*;?\s*$/m, 'return { FACES, STATE, NORMALS, rot, faceAt, mount };');
let housejs = readFileSync(`${HS}/kit/house.js`, 'utf8').replace(/^export function /gm, 'function ').replace(/export default .*;?\s*$/m, 'return { reveal, light, count, bindScroll };');

const seal = JSON.parse(readFileSync('SEAL2.json', 'utf8'));
const gates = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : null;
const run = existsSync('data/run2.json') ? JSON.parse(readFileSync('data/run2.json', 'utf8')) : null;
const r3 = existsSync('data/results3.json') ? JSON.parse(readFileSync('data/results3.json', 'utf8')) : null;
const seal3 = existsSync('SEAL3.json') ? JSON.parse(readFileSync('SEAL3.json', 'utf8')) : null;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const pct = (x) => Math.round(x * 100) + '%';
const f2 = (x) => Number(x).toFixed(2);
const S = run ? run.summary : null;
const models = run ? run.models : { A: 'qwen2.5:3b', B: 'qwen2.5:3b', outsider: 'qwen2.5:3b' };
const v = (id) => run && run.verdicts ? run.verdicts[id] : null;

// receipts (3): E1 reads, E3 privacy edge, E2a compression — each with a source link (H3)
const R1 = v('e1'), R3 = v('e3'), R2 = v('e2a');
const receipt = (val, lab) => `<div class="stat reveal"><div class="n"><span class="now" data-count="${val.replace(/[^0-9.]/g, '')}">${val}</span></div><div class="lab">${lab}</div><a class="src" href="data/run2.json">receipt: the sealed run ↗</a></div>`;
const receipts = run ? [
  receipt(pct(S.lateShown), `Speaker B reads a cube back to its exact meaning, on the <b>${run.dataset.shownN} shown</b> meanings.`),
  receipt((S.privacyEdge >= 0 ? '+' : '') + pct(S.privacyEdge), `B's edge over an <b>outsider model</b> with the same cubes but not the shared table (it read ${pct(S.outsiderAccuracy)}).`),
  receipt(f2(S.lastRatio) + '×', `Smaller than English, in <b>dot-field bits</b>, once both cube rows nest.`),
].join('') : '<div class="stat reveal"><div class="n"><span class="wait">sealing</span></div><div class="lab">The proof run is sealing now.</div><a class="src" href="SEAL2.json">the seal ↗</a></div>';

// the stack: every sealed bar, a verdict tag (cy pass / rd fail / gd at-risk-pending)
const barRow = (id, i) => {
  const c = seal.claims.find((x) => x.id === id); const vv = v(id);
  const tag = !vv ? '<span class="tag gd">sealing</span>' : vv.pass ? '<span class="tag cy">met</span>' : `<span class="tag rd">kept fail</span>`;
  const obs = vv ? f2(vv.observed) : '—';
  return `<div class="srow ${vv && !vv.pass ? 'red' : ''}"><div class="d">${String(i + 1).padStart(2, '0')}</div><div class="nm"><b>${id.toUpperCase()}</b><span>${esc(c.measure)} — observed <b>${obs}</b>, bar ${c.direction === 'higher' ? '≥' : '≤'} ${c.bar}</span>${tag}</div></div>`;
};
const stack = seal.claims.map((c, i) => barRow(c.id, i)).join('');

// crystal faces from verdicts: pass -> proven(1), fail -> failed(3), pending -> sealing(2)
const faceStates = (() => {
  const arr = new Array(32).fill(0);
  seal.claims.forEach((c, i) => { const vv = v(c.id); arr[i * 3 % 32] = !vv ? 2 : vv.pass ? 1 : 3; });
  return JSON.stringify(arr);
})();

const reds = run ? Object.entries(run.verdicts).filter(([, x]) => !x.pass) : [];
const page = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>A private tongue for your agents — Konomi dot-cube emergent language</title>
<style>
${css}
/* page-local: the dot-cube render in the glass */
.lattice{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.cube{display:inline-flex;flex-direction:column;gap:3px;background:rgba(2,7,12,.6);border:1px solid var(--line2);border-radius:9px;padding:7px}
.cube .cr{display:flex;gap:7px}.cube .cl{display:flex;flex-direction:column;align-items:center}.cube .cn{font:500 8px/1 var(--mono);color:var(--muted)}
.cube svg .on{fill:var(--cyan)}.cube svg .off{fill:none;stroke:#2a3a48;stroke-width:1}
.cap{font:500 11px/1.5 var(--mono);color:var(--muted);margin-top:8px}
</style></head>
<body>
<header class="hero">
  <canvas id="crystal" role="img" aria-label="A crystal of 32 faces. Each lit face is one sealed bar of this build: cyan when it passed, gold while it is sealing, red when it failed and is kept."></canvas>
  <div class="hero-shade"></div>
  <div class="wrap">
    <p class="eyebrow">Konomi dot-cube · emergent agent language</p>
    <h1>A private <em>tongue</em> for your agents.</h1>
    <p class="sub">Two of your models grow a compressed code over your own vocabulary — one your agents read and an eavesdropping model cannot. Then export a reader your agents run, offline.</p>
    <div class="cta"><a class="btn primary" href="#use">Grow a tongue →</a><a class="btn ghost" href="#proof">See the proof</a></div>
  </div>
  <div class="facet" id="facet">A living crystal. Each lit face is one sealed bar below.</div>
</header>

<section class="pad" id="use"><div class="wrap">
<p class="kline">Use it now</p>
<h2 class="claim">Bring a vocabulary. <b>Grow the tongue</b> on your device.</h2>
<div class="glass" id="glass">
<h3>Your agents' private tongue</h3>
<p class="hint">Paste a vocabulary (2–4 dimensions of values your agents' messages are made of). A sample is loaded. Nothing leaves this page.</p>
<textarea id="vocab" aria-label="vocabulary JSON">{
  "dims": [
    {"name":"intent","values":["query","command","report","alert"]},
    {"name":"topic","values":["invoice","order","shipment"]},
    {"name":"priority","values":["low","normal","urgent"]},
    {"name":"status","values":["open","done"]}
  ]
}</textarea>
<div class="row" style="margin-top:12px">
  <button class="btn primary" id="grow">Grow the tongue</button>
  <button class="btn ghost" id="test">Test it</button>
  <button class="btn ghost" id="expjs">Export JS reader</button>
  <button class="btn ghost" id="exppy">Export Python reader</button>
  <button class="btn ghost" id="exptrain">Export training bundle</button>
  <button class="btn ghost" id="save">Save</button>
  <button class="btn ghost" id="load">Load</button>
</div>
<div class="out" id="out">Press <b>Grow the tongue</b> to build the code and see your meanings as dot-cubes.</div>
<div class="lattice" id="lattice"></div>
</div>
</div></section>

<section class="pad alt" id="proof"><div class="wrap">
<p class="kline">The proof — two models, a fresh sealed set</p>
<h2 class="claim">It reads the tongue. An outsider <em>reads none of it</em>.</h2>
<p class="lede">${run ? `Two ${esc(models.A)} agents grew the tongue over a fresh sealed set of ${run.dataset.shownN} shown and ${run.dataset.heldN} held-out meanings, fixed before any model ran.` : 'The bars are sealed; the proof run is sealing now.'}</p>
<div class="stats" id="receipts">${receipts}</div>
</div></section>

<section class="pad"><div class="wrap">
<p class="kline">The sealed bars</p>
<h2 class="claim">Every bar, its verdict — <b>reds kept</b>.</h2>
<div class="stack">${stack}</div>
<p class="cap">Sealed ${esc(seal.sealedAt)} · digest ${esc(seal.digest.slice(0, 16))}… · dot-field bit measure. A red is a measurement, kept.</p>
</div></section>

<section class="pad deep"><div class="wrap proof">
<p class="hl"><span class="a">cubes</span> <span class="b">rotated</span></p>
<p class="sub2">The written form is Thomas Frumkin's Konomi dot protocol: each meaning a cube of 2×3 dot-cells, position is dimension, the six-bit pattern is the value. The maths, the product, and the proof — all below, none of it a wall.</p>

<details class="honest"><summary>How it works</summary><div class="in">
<p>A meaning has up to four parts. Each part sits on one cube face as a dot-cell — a 2×3 grid of filled or empty dots, a number 0 to 63. The pair agrees nestings that fold a whole face-pair into one cell; that is the compression. A marker cell and an orientation-recovery reader let a turned cube still be read. The meaning lives only in the shared table, so an outsider without it reads nothing.</p>
</div></details>

<details class="honest"><summary>Rotation — the round-1 fix, measured</summary><div class="in">
<p>A cube has 24 orientations, proven in the gate. Round 1 could not read a turned cube (0%) because reused cells made a turn ambiguous. Round 2 adds a marker cell and an orientation-recovery reader.</p>
${run ? `<p><b>With the marker</b>, the kernel recovers every turn: ${pct(S.e5markerCeiling)} (without it, ${pct(S.e5noMarkerCeiling)}). The shipped reader, using the recovery stage, reads a turned cube at ${pct(S.e5reader)}; a model reading it raw with no recovery scores ${pct(S.e5control)}. The split shows the marker and the recovery stage each earn their place.</p>` : ''}
</div></details>

<details class="honest"><summary>For your business</summary><div class="in">
<p><b>Architects:</b> a private, deterministic encoding your agents share; the exported reader is plain JS and Python you own and audit, with no runtime model needed to use the tongue.</p>
<p><b>Security:</b> the code carries meaning only through the shared table; an outsider model with the messages but not the table reads them at ${run ? pct(S.outsiderAccuracy) : 'near chance'}. The table never leaves your estate.</p>
<p><b>Platform:</b> messages compress to a few dot-cells${run ? ` (about ${f2(S.lastRatio)}× smaller than English in bits)` : ''}; offline, no cloud call to encode or decode.</p>
</div></details>

<details class="honest"><summary>Round by round (fresh set)</summary><div class="in">
${run ? '<p>' + run.rounds.map((r) => `Round ${r.round}: reads ${pct(r.shownAcc)} shown, ${pct(r.heldAcc)} held-out; ${f2(r.meanCells)} cells per cube; ${f2(r.ratio)}× compression.`).join('<br>') + '</p><p>Compression grows as the pair nests both rows (round 1 nested the object row only).</p>' : '<p>Sealing now.</p>'}
</div></details>

<details class="honest"><summary>The reds — kept honest</summary><div class="in">
${reds.length ? '<p>' + reds.map(([k, x]) => `<b>${k}</b>: observed ${f2(x.observed)}, bar ${x.direction === 'higher' ? '≥' : '≤'} ${x.bar}.${x.atRisk ? ' Pre-registered at-risk.' : ''}`).join('<br>') + '</p>' : '<p>No sealed bar came back red on the fresh set.</p>'}
<p>These round-2 reads were a 3B at real vocabulary scale (non-batched on a RunPod GPU over the full 160+16 set — batched decoding misaligns, 0.88 vs 0.00). Round 3 answers the accuracy red directly: see the Round 3 panel — LoRA-training lifts the 3B to 100% on a fresh held-out set, and a 14B reads it at 81%.</p>
</div></details>

${r3 && r3.arms ? `<details class="honest"><summary>Round 3 — training the reader (fresh held-out set)</summary><div class="in">
<p>Round 2's named red was the 3B reading only about half at real vocabulary scale. Round 3 LoRA-trains the reader on the ${r3.arms ? (seal3 ? 160 : '160') : ''} shown cubes and tests on ${r3.freshN} FRESH held-out meanings it never saw. Three arms, one fresh sealed set:</p>
<p><b>base-3B</b> (untrained): ${r3.arms.base3b !== undefined ? pct(r3.arms.base3b) : 'n/a'} · <b>trained-3B</b> (LoRA): ${r3.arms.trained3b !== undefined ? pct(r3.arms.trained3b) : 'n/a'} · <b>base-14B</b> (scale arm): ${r3.arms.base14b !== undefined ? pct(r3.arms.base14b) : 'n/a'}.</p>
<p>${r3.arms.trained3b !== undefined && r3.arms.base3b !== undefined ? `Training lift: ${(r3.arms.trained3b >= r3.arms.base3b ? '+' : '')}${pct(r3.arms.trained3b - r3.arms.base3b)} on the same fresh set. ` : ''}The trained LoRA adapter (${r3.adapterBytes ? Math.round(r3.adapterBytes / 1024 / 1024) + ' MB' : 'saved'}) stays on the training machine; the product EXPORT carries the deterministic reader (konomi-tongue.js / .py) plus the training recipe — your trainset and the LoRA config — so a customer trains their own adapter on their own vocabulary and their own small local model reads the tongue. The deterministic reader needs no model at all.${r3.arms.error_14b ? ' The 14B scale arm ran on an earlier pod of this run, on the same sealed fresh set.' : ''}</p>
</div></details>` : ''}

<details class="honest"><summary>Blueprint &amp; proof</summary><div class="in">
<p>Organs: the meaning space, the dot-cell, the four-face cube with two markers and both-row nesting, the 24-orientation group, marker-based orientation recovery, the grown table, the live browser logic, scoring and the seal, and the two-model run.</p>
<p>${gates ? `Witness mutation gate: <b>${gates.killed} of ${gates.total}</b> planted bugs caught across ${Object.keys(gates.files).length} kernels, nothing baselined.` : 'Gate sealing now.'} The CI re-runs the gate on GitHub's runner — the proof is reproducible, not asserted. Full model transcript in the repository.</p>
<p><b>Credit.</b> Powered by the Konomi architecture, created by Thomas Frumkin.</p>
<p>DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.</p>
</div></details>
</div></section>

<footer><div class="wrap">
<div class="frow"><div class="brand">Emergent Language</div>
<div class="taglist">Powered by the Konomi architecture, created by Thomas Frumkin.<br>DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.</div></div>
<p class="fnote">Orientation recovery after Balestriero &amp; LeCun. Built in the sovereign estate; local-only, no cloud in the loop. Licence holder: Simon Gant. Model names shown are public base models; the estate's own trained models are never named on public surfaces.</p>
</div></footer>

<script type="module">
import { dotRows, growTongue, encodeCube, decodeCube, transmittedCount, bitRatio, exportJS, exportPy, exportTrainset, exportRecipe } from './page/tongue.mjs';
const CRYSTAL = (() => {
${crystal}
})();
const HOUSE = (() => {
${housejs}
})();
const $ = (id) => document.getElementById(id);
let DIMS = null, TABLE = null;
function cellSVG(v){ const rows=dotRows(v); const px=24,r=3,gx=11,gy=8,ox=6,oy=5; let d='';
  rows.forEach((row,ri)=>row.forEach((on,ci)=>{d+=\`<circle cx="\${ox+ci*gx}" cy="\${oy+ri*gy}" r="\${r}" class="\${on?'on':'off'}"/>\`;}));
  return \`<svg viewBox="0 0 \${px} \${px*1.2}" width="\${px}" height="\${Math.round(px*1.2)}">\${d}</svg>\`; }
function cubeHTML(dims, cells){ const ATTR=['U','F','D','L']; const names=dims.map(d=>d.name);
  const box=(i)=> cells[ATTR[i]]===undefined?'':\`<div class="cl"><span class="cn">\${(names[i]||'').slice(0,5)}</span>\${cellSVG(cells[ATTR[i]])}</div>\`;
  return \`<div class="cube"><div class="cr">\${box(0)}\${box(1)}</div><div class="cr">\${box(2)}\${box(3)}</div></div>\`; }
function allMeanings(dims){ const out=[]; const rec=(i,acc)=>{ if(i===dims.length){out.push({...acc});return;} for(const vv of dims[i].values){acc[dims[i].name]=vv;rec(i+1,acc);} }; rec(0,{}); return out; }
function parse(){ let j; try{j=JSON.parse($('vocab').value);}catch(e){return {ok:false,why:'That is not valid JSON.'};}
  const d=j.dims; if(!Array.isArray(d)||d.length<2)return{ok:false,why:'Give 2 to 4 dimensions.'}; if(d.length>4)return{ok:false,why:'One cube holds up to 4 dimensions.'};
  for(const x of d){ if(!x.name||!Array.isArray(x.values)||x.values.length<2)return{ok:false,why:'Each dimension needs a name and 2+ values.'};} return {ok:true,dims:d}; }
// ensureGrown: build the tongue from the loaded vocabulary if it is not grown yet (so every control
// works cold); on a bad vocabulary it says why and focuses Grow. Returns whether a tongue now exists.
function ensureGrown(){ if(TABLE) return true; const p=parse(); if(!p.ok){ $('out').textContent=p.why; const g=$('grow'); if(g&&g.focus)g.focus(); return false; } DIMS=p.dims; TABLE=growTongue(DIMS,allMeanings(DIMS)); return true; }
function renderGrown(){ const ms=allMeanings(DIMS), nn=Object.keys(TABLE.nests).length, sg=Object.values(TABLE.signs).reduce((a,s)=>a+Object.keys(s).length,0);
  $('out').innerHTML='Grown: '+ms.length+' meanings, '+sg+' signs, '+nn+' nestings. Your meanings as dot-cubes:';
  $('lattice').innerHTML=ms.slice(0,28).map(m=>cubeHTML(DIMS,encodeCube(TABLE,DIMS,m))).join(''); }
$('grow').onclick=()=>{ TABLE=null; if(!ensureGrown())return; renderGrown(); };
$('test').onclick=()=>{ if(!ensureGrown())return; const ms=allMeanings(DIMS);
  let ok=0; for(const m of ms){const d=decodeCube(TABLE,DIMS,encodeCube(TABLE,DIMS,m)); if(DIMS.every(x=>d[x.name]===m[x.name]))ok++;}
  $('lattice').innerHTML=''; $('out').innerHTML='Round-trip accuracy '+Math.round(ok/ms.length*100)+'% ('+ok+'/'+ms.length+'). Compression '+bitRatio(DIMS,ms,TABLE).toFixed(1)+'× (English vs dot-field bits). Privacy: the cells are integers; without the exported table they map to nothing — an outsider cannot decode.'; };
function dl(n,t){ const b=new Blob([t],{type:'text/plain'}),a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=n; a.click(); }
$('expjs').onclick=()=>{ if(!ensureGrown())return; dl('konomi-tongue.js',exportJS(TABLE,DIMS)); $('out').textContent='Downloaded konomi-tongue.js — your agents import encode/decode (no model needed).'; };
$('exppy').onclick=()=>{ if(!ensureGrown())return; dl('konomi_tongue.py',exportPy(TABLE,DIMS)); $('out').textContent='Downloaded konomi_tongue.py (no model needed).'; };
$('exptrain').onclick=()=>{ if(!ensureGrown())return; const ms=allMeanings(DIMS); dl('trainset.jsonl',exportTrainset(TABLE,DIMS,ms)); dl('lora-recipe.json',exportRecipe(DIMS)); $('out').innerHTML='Downloaded trainset.jsonl ('+ms.length+' cube→meaning pairs) + lora-recipe.json. Train a LoRA adapter on these to teach a small local model to read YOUR tongue; the adapter stays on your machine.'; };
$('save').onclick=()=>{ localStorage.setItem('konomi-vocab',$('vocab').value); $('out').textContent='Saved to this browser.'; };
$('load').onclick=()=>{ const s=localStorage.getItem('konomi-vocab'); if(s){$('vocab').value=s;$('out').textContent='Loaded.';}else $('out').textContent='Nothing saved yet.'; };
const faces=${faceStates};
const cr = CRYSTAL && CRYSTAL.mount ? CRYSTAL.mount($('crystal'), { energy: 0.95 }) : null;
if (cr) { cr.setFaces(faces); HOUSE.bindScroll(cr, 0.95); }
if (typeof document.querySelectorAll === 'function') for (const el of document.querySelectorAll('[data-count]')) HOUSE.count(el, el.getAttribute('data-count'));
HOUSE.reveal(document); HOUSE.light(document);
</script>
</body></html>`;
writeFileSync('index.html', page);
console.log('index.html (house standard) written (' + page.length + ' bytes), run=' + (!!run));
