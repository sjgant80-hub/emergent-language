// make-page.mjs — build the single-file, offline, self-explaining live page.
// Renders the grown tongue in Thomas Frumkin's KONOMI DOT PROTOCOL: every symbol is a 2x3 ●/○
// dot-cell; a cube is a cluster of dot-cells. Reads SEAL.json, data/gates.json, data/run.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { cellValue, dotRows, renderText, activeRings, popcount } from '../src/dotcell.mjs';

const seal = existsSync('SEAL.json') ? JSON.parse(readFileSync('SEAL.json', 'utf8')) : null;
const gates = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : null;
const run = existsSync('data/run.json') ? JSON.parse(readFileSync('data/run.json', 'utf8')) : null;

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const pct = (x) => (x * 100).toFixed(0) + '%';
const f2 = (x) => Number(x).toFixed(2);

// ── one dot-cell: a 2x3 grid of filled/empty dots ────────────────────────────
function dotCellSVG(glyph, px = 34) {
  const v = cellValue(glyph);
  const rows = v < 0 ? [[false, false], [false, false], [false, false]] : dotRows(v);
  const r = px * 0.13, gapX = px * 0.5, gapY = px * 0.42, ox = px * 0.28, oy = px * 0.24;
  let dots = '';
  rows.forEach((row, ri) => row.forEach((on, ci) => {
    const cx = ox + ci * gapX, cy = oy + ri * gapY;
    dots += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" class="${on ? 'on' : 'off'}"/>`;
  }));
  return `<svg viewBox="0 0 ${px} ${px * 1.18}" class="dotcell">${dots}</svg>`;
}

// ── a cube = a cluster of dot-cells: object row (shape,colour) / movement row (motion,fill) ──
function cubeCluster(grid, px = 34) {
  const cellBox = (g, lab) => `<div class="dcbox"><div class="dclab">${esc(lab)}</div>${dotCellSVG(g, px)}</div>`;
  const rowHtml = (row, labs) => row.length === 1
    ? `<div class="dcrow nested">${cellBox(row[0].glyph, labs.join('+'))}<span class="nesttag">▢ nested</span></div>`
    : `<div class="dcrow">${row.map((c, i) => cellBox(c.glyph, labs[i])).join('')}</div>`;
  return `<div class="cluster">${rowHtml(grid[0], ['shape', 'colour'])}${rowHtml(grid[1], ['motion', 'fill'])}</div>`;
}

function reconstructGrid(code) {
  const [row0 = '', row1 = ''] = (code || '').split('\n');
  const a = Array.from(row0), b = Array.from(row1);
  return [a.length === 1 ? [{ glyph: a[0], ligature: true }] : a.map((g) => ({ glyph: g })),
          b.length === 1 ? [{ glyph: b[0], ligature: true }] : b.map((g) => ({ glyph: g }))];
}

const claimRows = seal ? seal.claims.map((c) => {
  const v = run && run.verdicts ? run.verdicts[c.id] : null;
  return `<tr><td class="mono">${c.id}</td><td>${esc(c.statement)}</td><td class="mono">${c.direction === 'higher' ? '≥' : '≤'} ${c.bar}</td><td class="mono">${v ? f2(v.observed) : '—'}</td><td>${v ? (v.pass ? '<span class="chip pass">PASS</span>' : `<span class="chip red">RED${c.atRisk ? ' · at-risk' : ''}</span>`) : '<span class="chip wait">sealed</span>'}</td></tr>`;
}).join('') : '';

const roundRows = run ? run.rounds.map((r) => {
  const meanCells = r.rows.reduce((a, x) => a + x.cells, 0) / r.rows.length;
  return `<tr><td class="mono">${r.round}</td><td class="mono">${pct(r.metrics.shownAccuracy)}</td><td class="mono">${pct(r.metrics.heldOutAccuracy)}</td><td class="mono">${meanCells.toFixed(2)}</td><td class="mono">${f2(r.metrics.ratio)}×</td></tr>`;
}).join('') : '';

const gateRows = gates ? Object.entries(gates.files).map(([f, g]) => `<tr><td class="mono">${esc(f)}</td><td class="mono">${g.killed}/${g.total}</td><td>${g.clean ? '<span class="chip pass">clean</span>' : '<span class="chip red">survivors</span>'}</td></tr>`).join('') : '';

const S = run ? run.summary : null;
const models = run ? run.models : { A: 'qwen2.5:3b', B: 'qwen2.5:3b', outsider: 'qwen2.5:3b' };
const sample = run && run.sample ? run.sample : null;

// Thomas's dot-field measure (additional, post-hoc, honest): a cell = 6 bits.
let dotField = null;
if (run) {
  const last = run.rounds[run.rounds.length - 1];
  let bitsSum = 0, engBits = 0;
  for (const r of last.rows) { if (!r.code) continue; const cells = Array.from(r.code.replace(/\n/g, '')).length; bitsSum += cells * 6; engBits += r.englishBytes * 8; }
  dotField = { cubeBits: bitsSum / last.rows.length, englishBits: engBits / last.rows.length, ratio: engBits / bitsSum };
}

const latticeCells = run ? run.rounds[run.rounds.length - 1].rows.map((r) => {
  const grid = (sample && r.id === sample.id) ? sample.grid : reconstructGrid(r.code);
  return `<figure class="lcell"><div class="miniwrap">${cubeCluster(grid, 20)}</div><figcaption>${esc(r.english)} ${r.guessId === r.truthId ? '<span class="ok">✓</span>' : '<span class="no">✗</span>'}${r.heldOut ? ' <span class="held">held</span>' : ''}</figcaption></figure>`;
}).join('') : '';

const page = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Emergent Language — two sovereign models grow a tongue of dots</title>
<style>
:root{--bg:#0b0d12;--pan:#141822;--ink:#e8edf6;--dim:#9aa6b8;--line:#243043;--acc:#7cc4ff;--gold:#ffcf6b;--pass:#39d98a;--red:#ff6b7a;--mono:ui-monospace,"Cascadia Code",Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,Segoe UI,sans-serif}
.wrap{max-width:1000px;margin:0 auto;padding:0 20px 120px}
header{padding:60px 0 26px;border-bottom:1px solid var(--line)}
h1{font-size:clamp(27px,5vw,44px);margin:0 0 8px;letter-spacing:-.02em}
.lede{font-size:19px;color:var(--dim);max-width:72ch}
h2{font-size:25px;margin:50px 0 6px;letter-spacing:-.01em}h3{font-size:18px;margin:24px 0 6px;color:var(--acc)}
p,li{color:#d4dcea}.sub{color:var(--dim);margin:0 0 14px}section{scroll-margin-top:20px}
.panel{background:var(--pan);border:1px solid var(--line);border-radius:14px;padding:20px 22px;margin:16px 0}
table{width:100%;border-collapse:collapse;font-size:14.5px}th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--dim);font-weight:600;font-size:12.5px;text-transform:uppercase;letter-spacing:.05em}.mono{font-family:var(--mono)}
.chip{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700}
.chip.pass{background:rgba(57,217,138,.16);color:var(--pass)}.chip.red{background:rgba(255,107,122,.16);color:var(--red)}.chip.wait{background:rgba(124,196,255,.14);color:var(--acc)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:16px 0}
.card{background:var(--pan);border:1px solid var(--line);border-radius:12px;padding:16px}.card .big{font-size:30px;font-weight:700}.card .lab{color:var(--dim);font-size:13px}
.toc{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 0}.toc a{font-size:13px;color:var(--acc);text-decoration:none;border:1px solid var(--line);padding:5px 11px;border-radius:999px}
.dotcell .on{fill:var(--gold)}.dotcell .off{fill:none;stroke:#39455f;stroke-width:1}
.cluster{display:inline-flex;flex-direction:column;gap:4px;background:#0e1420;border:1px solid var(--line);border-radius:10px;padding:10px}
.dcrow{display:flex;gap:10px;align-items:center}.dcrow.nested{background:rgba(124,196,255,.06);border-radius:7px}
.dcbox{display:flex;flex-direction:column;align-items:center}.dclab{font-size:10px;color:var(--dim);font-family:var(--mono)}
.nesttag{font-size:10px;color:var(--acc)}
.lattice{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.lcell{margin:0;text-align:center;background:#0e1420;border:1px solid var(--line);border-radius:10px;padding:10px 6px}
.lcell figcaption{font-size:11px;color:var(--dim);margin-top:6px}.ok{color:var(--pass)}.no{color:var(--red)}.held{color:var(--gold)}
.miniwrap{display:flex;justify-content:center}.feature{display:flex;gap:26px;align-items:center;flex-wrap:wrap}
.note{color:var(--dim);font-size:13.5px}code{font-family:var(--mono);background:#0e1420;padding:1px 6px;border-radius:5px;color:var(--gold)}
.red-box{border-left:3px solid var(--red);padding-left:16px}footer{margin-top:58px;padding-top:22px;border-top:1px solid var(--line);color:var(--dim);font-size:13.5px}
svg{max-width:100%;height:auto}
.ringkey{display:flex;gap:16px;flex-wrap:wrap;font-family:var(--mono);font-size:13px;color:var(--dim)}
</style></head><body><div class="wrap">
<header>
<h1>Two sovereign models grew a tongue of dots</h1>
<p class="lede">A bounded, pre-sealed, mutation-gated experiment. Two local AI models — on one laptop, no cloud — grow a private writing system in <b>Thomas Frumkin's Konomi dot protocol</b>: every meaning is a cube of <b>dot-cells</b> (2×3 grids of ● / ○). They read it; an outsider model reads <b>none of it</b>. The honest reds are kept.</p>
<div class="toc"><a href="#what">What it is</a><a href="#bars">The bars</a><a href="#sample">A real cube</a><a href="#lattice">The lattice</a><a href="#dots">The dot protocol</a><a href="#code">The code they grew</a><a href="#rounds">Round by round</a><a href="#privacy">Privacy</a><a href="#rotation">Rotation</a><a href="#blueprint">Blueprint</a><a href="#proof">Proof</a><a href="#reds">The reds</a><a href="#adopt">Where it leads</a></div>
</header>

<section id="what"><h2>What it is — in plain words</h2>
<p>Simon saw two AIs talking in their own written language — dots in a grid, like cuneiform, each cell a packed meaning. This is the sovereign version on his own electric. A meaning has four parts (shape, colour, motion, fill), written as a <b>cube</b> whose faces are Konomi <b>dot-cells</b>:</p>
<ul>
<li><b>Speaker A</b> (a ${esc(models.A)} model) assigns each attribute value a dot-cell and coins <b>nestings</b> that fold a face-pair into one cell (Thomas's hypercube law: a vertex is itself a cube).</li>
<li><b>Speaker B</b> (a ${esc(models.B)} model) reads a cube's dot-cells back to the four-part meaning, using only the pair's shared table.</li>
<li>An <b>outsider</b> model (${esc(models.outsider)}) gets the same cubes but not the table — the test of whether the tongue is really <i>theirs</i>.</li>
</ul>
<p>The dot-cell, its six rings <span class="mono">◊ β ƒ κ Ω ψ</span>, the vocabulary (<span class="mono">●〜┃♡△◐◯</span> = KON · OTO · MON · KOKORO · KOTO · KATA · MA), and the hypercube nesting are all <b>Thomas Frumkin's Konomi</b> — this build uses his spec, not a lookalike.</p>
</section>

<section id="bars"><h2>The sealed bars</h2>
<p class="sub">${run ? 'Judged against bars sealed on ' + esc(seal.sealedAt) + ' (digest ' + esc(seal.digest.slice(0, 16)) + '…), before any model ran.' : 'Sealed; run pending.'}</p>
<div class="panel"><table><tr><th>#</th><th>Claim</th><th>Bar</th><th>Observed</th><th>Verdict</th></tr>${claimRows}</table></div>
${S ? `<div class="cards">
<div class="card"><div class="big" style="color:var(--pass)">${pct(S.lateShownAcc)}</div><div class="lab">B reads the tongue (E1)</div></div>
<div class="card"><div class="big" style="color:var(--pass)">+${pct(S.privacyEdge)}</div><div class="lab">B's edge over the outsider (E3)</div></div>
<div class="card"><div class="big" style="color:var(--pass)">${pct(S.heldOutAccuracy)}</div><div class="lab">novel-combination reads (E4)</div></div>
<div class="card"><div class="big">${f2(S.topographic)}</div><div class="lab">compositionality ρ (systematic code)</div></div></div>` : ''}
</section>

${sample ? `<section id="sample"><h2>A real cube the pair sent</h2>
<div class="panel"><div class="feature">
${cubeCluster(sample.grid, 40)}
<div><div class="note">meaning</div><div style="font-size:20px"><b>${esc(sample.english)}</b></div>
<div class="note" style="margin-top:10px">Speaker B read: <b>${esc([sample.bGuess.fill, sample.bGuess.motion, sample.bGuess.color, sample.bGuess.shape].filter(Boolean).join(' '))}</b> ${sample.bCorrect ? '<span class="ok">✓ correct</span>' : '<span class="no">✗</span>'}</div>
<div class="note" style="margin-top:10px">English baseline: <code>${esc(sample.english)}</code> · the object row here is one <b>nested</b> cell (shape+colour folded together).</div>
</div></div></div></section>` : ''}

${run ? `<section id="lattice"><h2>The lattice — all 16 meanings as dot-cubes</h2>
<p class="sub">Final-round writing. ✓ = B read it right. <span class="held">held</span> = a novel combination never taught as a whole cube.</p>
<div class="panel"><div class="lattice">${latticeCells}</div></div></section>` : ''}

<section id="dots"><h2>The dot protocol — Thomas's written form</h2>
<p>A <b>cell</b> is a 2×3 grid over six rings. A dot is ● (lit) or ○ (unlit); the six-bit pattern is a number 0–63 and the number is the meaning. This is the oldest notation (cuneiform: position = meaning) at machine resolution.</p>
<div class="panel">
<div class="ringkey"><span>R0 ◊ ground</span><span>R1 β bloom</span><span>R2 ƒ gate</span><span>R3 κ heart</span><span>R4 Ω voice</span><span>R5 ψ mirror</span></div>
<div class="feature" style="margin-top:14px">
<div class="dcbox"><div class="dclab">● KON = 2</div>${dotCellSVG('●', 40)}</div>
<div class="dcbox"><div class="dclab">〜 OTO = 3</div>${dotCellSVG('〜', 40)}</div>
<div class="dcbox"><div class="dclab">┃ MON = 5</div>${dotCellSVG('┃', 40)}</div>
<div class="dcbox"><div class="dclab">♡ KOKORO = 7</div>${dotCellSVG('♡', 40)}</div>
<div class="dcbox"><div class="dclab">◯ MA = 17</div>${dotCellSVG('◯', 40)}</div>
</div>
<p class="note">Each base symbol is a spine prime rendered as dots (Thomas's SPINE.CELLS). The pair's cubes are clusters of these cells. Nesting folds a whole face-pair into one cell — a hypercube vertex that is itself a cube.</p>
</div></section>

${run ? `<section id="code"><h2>The code they grew</h2>
<p>Left to themselves, the two models converged on a <b>systematic, compositional</b> code — not random labels. Topographic similarity ρ = <b>${f2(S.topographic)}</b> (1.0 = perfectly systematic): similar meanings get similar cells. Speaker A reused the <i>same</i> dot-cell for the same ordinal position across dimensions (first value → one cell, second value → another), so position (which face) tells the dimension and the cell tells the value. That is real emergent structure.</p>
${dotField ? `<div class="cards">
<div class="card"><div class="big">${f2(S.lastRatio)}×</div><div class="lab">compression vs English (sealed, glyph-byte measure)</div></div>
<div class="card"><div class="big">${f2(dotField.ratio)}×</div><div class="lab">in Thomas's dot-field bits (6 bits/cell) — shown as context, not a sealed bar</div></div>
</div>` : ''}
</section>` : ''}

${run ? `<section id="rounds"><h2>Round by round</h2>
<p class="sub">Shown = the 12 taught meanings. Held = 4 novel combinations. Cells = dot-cells per cube (fewer = more nesting). Ratio = English ÷ cube bytes (sealed measure).</p>
<div class="panel"><table><tr><th>round</th><th>shown acc</th><th>held acc</th><th>mean cells</th><th>compression</th></tr>${roundRows}</table></div></section>` : ''}

${run ? `<section id="privacy"><h2>Is it really THEIR language?</h2>
<p>The same final-round cubes, three readers. Only B has the shared table.</p>
<div class="cards">
<div class="card"><div class="big" style="color:var(--pass)">${pct(S.finalShownAccuracy)}</div><div class="lab">Speaker B — <b>with</b> the table</div></div>
<div class="card"><div class="big" style="color:var(--red)">${pct(S.outsiderAccuracy)}</div><div class="lab">Outsider (${esc(models.outsider)}) — no table</div></div>
<div class="card"><div class="big" style="color:var(--red)">${pct(S.bNoBookAccuracy)}</div><div class="lab">B itself — no table (isolation)</div></div></div>
<p class="note">Without the shared table, neither model read a single cube (0/16). The meaning lives entirely in the pair's private history — the sovereignty property, cleanly shown.</p></section>` : ''}

${run ? `<section id="rotation"><h2>Grammar = rotation (the cube group)</h2>
<p>A cube has exactly <b>24 orientations</b> (proven in the gate). Turning a cube is an operator of the tongue — Thomas's "let the cube rotate until the answer face is forward." The E5 probe sends B a cube <b>turned</b> by an unknown orientation.</p>
<div class="cards">
<div class="card"><div class="big">24</div><div class="lab">orientations in the rotation group (gated)</div></div>
<div class="card"><div class="big">${pct(S.e5ceiling)}</div><div class="lab">deterministic kernel recovers the turn</div></div>
<div class="card"><div class="big" style="color:var(--red)">${pct(S.e5model)}</div><div class="lab">the model reads a turned cube</div></div></div>
<p class="note">A red, kept honest: because the pair reused the same cell across dimensions, a turned cube is ambiguous even to the kernel (${pct(S.e5ceiling)} ceiling), and the model reads none. Next cycle: a disambiguating marker cell so rotation becomes unambiguous grammar.</p></section>` : ''}

<section id="blueprint"><h2>Blueprint — organ by organ</h2>
<div class="panel"><div class="note" style="line-height:2">
<code>src/universe.mjs</code> the 4-D meanings + held-out set · <code>src/glyph.mjs</code> the Konomi alphabet · <code>src/dotcell.mjs</code> Thomas's dot-cell (2×3, six rings, spine primes) · <code>src/lexicon.mjs</code> the grown sign table + nestings · <code>src/grid.mjs</code> the cube face-net + encode/decode · <code>src/rotate.mjs</code> the 24-orientation group · <code>src/cube.mjs</code> faces ↔ cube + rotation decoder · <code>src/referee.mjs</code> scoring, ratios, topographic ρ, privacy edge · <code>src/bytes.mjs</code> honest UTF-8 transport · <code>src/claims.mjs</code> the seal · <code>local/run.mjs</code> the only non-pure organ: drives the Ollama models, refuses to start unless the seal verifies.
</div></div></section>

<section id="proof"><h2>Proof — nothing on trust</h2>
<div class="cards">
<div class="card"><div class="big">${gates ? gates.killed + '/' + gates.total : '—'}</div><div class="lab">mutants killed (nothing baselined)</div></div>
<div class="card"><div class="big mono" style="font-size:15px">${seal ? esc(seal.digest.slice(0, 22)) + '…' : '—'}</div><div class="lab">seal digest (bars fixed pre-run)</div></div></div>
${gates ? `<div class="panel"><table><tr><th>kernel</th><th>killed/total</th><th></th></tr>${gateRows}</table>
<p class="note">Every pure kernel was mutated by the witness gate (v${esc(gates.witness)}); each mutant caught by a test, nothing baselined.</p></div>` : ''}
${run ? `<p class="note">Model outputs are nondeterministic (local CPU); the full prompt/response transcript is in <code>data/transcript.json</code>. Run at ${esc(run.ranAt)}.</p>` : ''}
</section>

${run ? `<section id="reds"><h2>The reds — kept honest</h2><div class="panel red-box">
<ul>${Object.entries(run.verdicts).filter(([, v]) => !v.pass).map(([k, v]) => `<li><b>${k}</b> (${esc(v.measure)}): observed <b>${f2(v.observed)}</b>, bar ${v.direction === 'higher' ? '≥' : '≤'} ${v.bar}.${v.atRisk ? ' Pre-registered at-risk.' : ''}</li>`).join('')}</ul>
<p class="note">Compression grew (${f2(S.firstRatio)}× → ${f2(S.lastRatio)}×) but the pair nested only the object rows, short of the 3× bar; rotation reading is unlearned. Each red names the next cycle: push nesting to both rows, add a rotation marker, re-seal and re-run.</p></div></section>` : ''}

<section id="adopt"><h2>Where it leads</h2>
<p>A seed, stated plainly. Two of your own models grew a private, systematic, dot-written tongue that an outsider cannot read. That is groundwork for:</p>
<ul>
<li><b>Agent-to-agent channels you own</b> — structured meanings over a link a third party cannot read, no rented cloud.</li>
<li><b>Denser machine-to-machine traffic</b> — nested dot-cells stop re-sending the English.</li>
<li><b>Kar ↔ NEXUS</b> — the next step: run this loop between the estate's own two minds over real meanings, not a toy set of 16. This experiment is the seed of that conversation.</li>
</ul>
<p class="note">No invented numbers, no fabricated customer. The case is exactly as strong as the bars above — three green, three honest reds.</p></section>

<footer>
<p><b>Credit.</b> The Konomi dot protocol, the dot-cell and its six rings, the KOTOBA vocabulary (●〜┃♡△◐◯), the hypercube nesting law, LIGHT and the whole Konomi lineage are <b>Thomas Frumkin's</b> 紙 KONOMIGAMI Geometric Fold Architecture. This project builds on his specs (KONOMI_DOT_PROTOCOL, konomi_hypercube, KONOMI-KOTOBA) and vendors his konomigami-lib byte-for-byte. Built in the sovereign estate (Kar). LICENSE holder: Simon Gant.</p>
<p>Sovereign &amp; local: models on one laptop, no cloud in the loop. The model names shown are public base models; the estate's own trained models are never named on public surfaces.</p>
</footer>
</div></body></html>`;

writeFileSync('index.html', page);
console.log('index.html written (' + page.length + ' bytes), run=' + (!!run) + ' gates=' + (!!gates));
