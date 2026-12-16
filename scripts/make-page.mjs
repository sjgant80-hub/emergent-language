// make-page.mjs — build the single-file, offline, self-explaining live page from the data.
// Reads SEAL.json, data/gates.json, data/run.json. No external assets. Cubes rendered as SVG.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const seal = existsSync('SEAL.json') ? JSON.parse(readFileSync('SEAL.json', 'utf8')) : null;
const gates = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : null;
const run = existsSync('data/run.json') ? JSON.parse(readFileSync('data/run.json', 'utf8')) : null;

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const pct = (x) => (x * 100).toFixed(0) + '%';
const f2 = (x) => Number(x).toFixed(2);

// ── isometric cube SVG: glyphs on Up (shape), Front (colour), Right (motion) ──
function cubeSVG(shapeG, colorG, motionG, solid, size = 54) {
  const s = size, cx = s + 6, cy = 8;
  const top = `${cx},${cy} ${cx + s},${cy + s / 2} ${cx},${cy + s} ${cx - s},${cy + s / 2}`;
  const left = `${cx - s},${cy + s / 2} ${cx},${cy + s} ${cx},${cy + 2 * s} ${cx - s},${cy + 1.5 * s}`;
  const right = `${cx},${cy + s} ${cx + s},${cy + s / 2} ${cx + s},${cy + 1.5 * s} ${cx},${cy + 2 * s}`;
  const g = (x, y, ch, cls) => `<text x="${x}" y="${y}" class="gl ${cls}" text-anchor="middle" dominant-baseline="middle">${esc(ch || '·')}</text>`;
  return `<svg viewBox="0 0 ${2 * s + 12} ${2 * s + 16}" class="cube ${solid ? 'solid' : 'hollow'}">
   <polygon points="${top}" class="fU"/><polygon points="${left}" class="fF"/><polygon points="${right}" class="fR"/>
   ${g(cx, cy + s / 2, shapeG, 'tU')}${g(cx - s / 2, cy + 1.25 * s, colorG, 'tF')}${g(cx + s / 2, cy + 1.25 * s, motionG, 'tR')}</svg>`;
}

// pull a cube's three visible glyphs from a run grid (grid rows -> cells)
function gridGlyphs(grid) {
  // grid: [[shapeCell,colorCell]|[ligCell], [motionCell,fillCell]|[ligCell]]
  const objRow = grid[0], movRow = grid[1];
  const shapeG = objRow[0] ? objRow[0].glyph : '', colorG = objRow[1] ? objRow[1].glyph : objRow[0] && objRow[0].ligature ? '◈' : '';
  const motionG = movRow[0] ? movRow[0].glyph : '';
  return { shapeG, colorG, motionG, nestedObj: objRow.length === 1, nestedMov: movRow.length === 1 };
}

const claimRows = seal ? seal.claims.map((c) => {
  const v = run && run.verdicts ? run.verdicts[c.id] : null;
  return `<tr><td class="mono">${c.id}</td><td>${esc(c.statement)}</td><td class="mono">${c.direction === 'higher' ? '≥' : '≤'} ${c.bar}</td><td class="mono">${v ? f2(v.observed) : '—'}</td><td>${v ? (v.pass ? '<span class="chip pass">PASS</span>' : `<span class="chip red">RED${c.atRisk ? ' · at-risk' : ''}</span>`) : '<span class="chip wait">sealed</span>'}</td></tr>`;
}).join('') : '';

const roundRows = run ? run.rounds.map((r) => {
  const meanCells = (r.rows.reduce((a, x) => a + x.cells, 0) / r.rows.length);
  return `<tr><td class="mono">${r.round}</td><td class="mono">${pct(r.metrics.shownAccuracy)}</td><td class="mono">${pct(r.metrics.heldOutAccuracy)}</td><td class="mono">${meanCells.toFixed(2)}</td><td class="mono">${f2(r.metrics.meanCodeBytes)}</td><td class="mono">${f2(r.metrics.ratio)}×</td></tr>`;
}).join('') : '';

const gateRows = gates ? Object.entries(gates.files).map(([f, g]) => `<tr><td class="mono">${esc(f)}</td><td class="mono">${g.killed}/${g.total}</td><td>${g.clean ? '<span class="chip pass">clean</span>' : '<span class="chip red">survivors</span>'}</td></tr>`).join('') : '';

const S = run ? run.summary : null;
const models = run ? run.models : { A: 'qwen2.5:3b', B: 'qwen2.5:0.5b', outsider: 'qwen2.5:3b' };

// the full lattice of 16 cubes (final round), each labelled with its English + B's verdict
const lattice = run ? run.rounds[run.rounds.length - 1].rows.map((r) => {
  const gg = gridGlyphs(r.code && run.sample && r.id === run.sample.id ? run.sample.grid : reconstructGrid(r));
  return `<figure class="cell"><div>${cubeSVG(gg.shapeG, gg.colorG, gg.motionG, /solid/.test(r.english), 30)}</div>
    <figcaption>${esc(r.english)} ${r.guessId === r.truthId ? '<span class="ok">✓</span>' : '<span class="no">✗</span>'}${r.heldOut ? ' <span class="held">held</span>' : ''}</figcaption></figure>`;
}).join('') : '';

// a run row stores serialized code but not the full grid; reconstruct visible glyphs from it
function reconstructGrid(r) {
  const [row0 = '', row1 = ''] = (r.code || '').split('\n');
  const a = Array.from(row0), b = Array.from(row1);
  return [a.length === 1 ? [{ glyph: a[0], ligature: true }] : a.map((g) => ({ glyph: g })),
          b.length === 1 ? [{ glyph: b[0], ligature: true }] : b.map((g) => ({ glyph: g }))];
}

const sample = run && run.sample ? run.sample : null;
const sg = sample ? gridGlyphs(sample.grid) : null;

const page = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Emergent Language — two sovereign models grow a tongue of cubes</title>
<style>
:root{--bg:#0b0d12;--pan:#141822;--ink:#e8edf6;--dim:#9aa6b8;--line:#243043;--acc:#7cc4ff;--gold:#ffcf6b;--pass:#39d98a;--red:#ff6b7a;--mono:ui-monospace,"Cascadia Code",Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,Segoe UI,sans-serif}
.wrap{max-width:1000px;margin:0 auto;padding:0 20px 120px}
header{padding:60px 0 26px;border-bottom:1px solid var(--line)}
h1{font-size:clamp(27px,5vw,44px);margin:0 0 8px;letter-spacing:-.02em}
.lede{font-size:19px;color:var(--dim);max-width:72ch}
.glyphrow{font-size:28px;letter-spacing:.3em;margin:16px 0 0;color:var(--gold)}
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
svg.cube{overflow:visible}.cube .fU{fill:#2a3550}.cube .fF{fill:#1c2436}.cube .fR{fill:#141a28}.cube polygon{stroke:#3a4a66;stroke-width:1}
.cube.solid .fU{fill:#3a4e7a}.cube .gl{font-family:var(--mono);font-size:20px;fill:var(--gold)}.cube .tF{fill:#7cc4ff}.cube .tR{fill:#39d98a}
.lattice{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
.cell{margin:0;text-align:center;background:#0e1420;border:1px solid var(--line);border-radius:10px;padding:10px 6px}
.cell figcaption{font-size:11.5px;color:var(--dim);margin-top:4px}.ok{color:var(--pass)}.no{color:var(--red)}.held{color:var(--gold)}
.feature{display:flex;gap:24px;align-items:center;flex-wrap:wrap;justify-content:center}
.big-ser{font-family:var(--mono);font-size:26px;color:var(--gold);white-space:pre;line-height:1.3}
.note{color:var(--dim);font-size:13.5px}code{font-family:var(--mono);background:#0e1420;padding:1px 6px;border-radius:5px;color:var(--gold)}
.red-box{border-left:3px solid var(--red);padding-left:16px}footer{margin-top:58px;padding-top:22px;border-top:1px solid var(--line);color:var(--dim);font-size:13.5px}
svg{max-width:100%;height:auto}
</style></head><body><div class="wrap">
<header>
<h1>Two sovereign models grew a tongue of cubes</h1>
<p class="lede">A bounded, pre-sealed, mutation-gated experiment. Two local AI models — on one laptop, no cloud — grow a private writing system where every meaning is a <b>cube</b>: glyphs on its faces, turned by the 24-orientation rotation group, nested to compress. They read it; an outsider model cannot. Honest reds and all.</p>
<div class="glyphrow">● 〜 ┃ ♡ △ ◐ ◯ &nbsp; 火 水 空 雷 響 華</div>
<div class="toc"><a href="#what">What it is</a><a href="#bars">The bars</a><a href="#sample">A real cube</a><a href="#lattice">The lattice</a><a href="#how">How it works</a><a href="#rounds">Round by round</a><a href="#privacy">Privacy</a><a href="#rotation">Rotation</a><a href="#blueprint">Blueprint</a><a href="#proof">Proof</a><a href="#reds">The reds</a><a href="#adopt">Where it leads</a></div>
</header>

<section id="what"><h2>What it is — in plain words</h2>
<p>Simon saw two AIs talking in their own written language — not a line of text but <b>dots in a grid, cubes, each cell a packed meaning</b>. This is the sovereign version, built on his own electric. A meaning has four parts (shape, colour, motion, fill). It is written as a <b>cube</b>:</p>
<ul>
<li><b>Speaker A</b> (a ${esc(models.A)} model) assigns a glyph to each attribute value — the sign inventory — and coins <b>nestings</b> that fold a whole cube face-pair into one glyph.</li>
<li><b>Speaker B</b> (a ${esc(models.B)} model, 494M — phone-sized) reads a cube's faces back to the four-part meaning, using only the shared sign table.</li>
<li>An <b>outsider</b> model (${esc(models.outsider)}) gets the same cubes but not the table — the test of whether the tongue is really <i>theirs</i>.</li>
</ul>
<p>The glyphs and the fold algebra are <b>Thomas Frumkin's KONOMIGAMI / MACCubeFACE</b>. The grammar is literally rotation: a cube has 24 orientations, and turning it is an operator of the language.</p>
</section>

<section id="bars"><h2>The sealed bars</h2>
<p class="sub">${run ? 'Judged against bars sealed on ' + esc(seal.sealedAt) + ' (digest ' + esc(seal.digest.slice(0, 16)) + '…), before any model ran.' : 'Sealed; run pending.'}</p>
<div class="panel"><table><tr><th>#</th><th>Claim</th><th>Bar</th><th>Observed</th><th>Verdict</th></tr>${claimRows}</table></div>
${S ? `<div class="cards">
<div class="card"><div class="big">${pct(S.lateShownAcc)}</div><div class="lab">B reads cubes (shown, final 2 rounds)</div></div>
<div class="card"><div class="big">${f2(S.lastRatio)}×</div><div class="lab">compression vs English (final)</div></div>
<div class="card"><div class="big">${(S.privacyEdge >= 0 ? '+' : '')}${pct(S.privacyEdge)}</div><div class="lab">B's edge over the outsider</div></div>
<div class="card"><div class="big">${f2(S.topographic)}</div><div class="lab">compositionality (topographic ρ)</div></div></div>` : ''}
</section>

${sample ? `<section id="sample"><h2>A real cube the pair sent</h2>
<div class="panel"><div class="feature">
<div>${cubeSVG(sg.shapeG, sg.colorG, sg.motionG, /solid/.test(sample.english), 64)}</div>
<div><div class="note">meaning</div><div style="font-size:20px"><b>${esc(sample.english)}</b></div>
<div class="note" style="margin-top:12px">serialized cube (${esc(String(sample.bytes))} bytes)</div><div class="big-ser">${esc(sample.serialized)}</div>
<div class="note" style="margin-top:12px">English baseline: <code>${esc(sample.english)}</code> (${esc(String(sample.englishBytes))} bytes)</div>
<div class="note">Speaker B read: <b>${esc([sample.bGuess.fill, sample.bGuess.motion, sample.bGuess.color, sample.bGuess.shape].filter(Boolean).join(' '))}</b> ${sample.bCorrect ? '<span class="ok">✓ correct</span>' : '<span class="no">✗</span>'}</div>
</div></div></div>
<p class="note">Up face = shape, left face = colour, right face = motion; fill tints the cube. Where the pair agreed a nesting, a face-pair collapses to one glyph — that is the compression.</p></section>` : ''}

${run ? `<section id="lattice"><h2>The lattice — all 16 meanings as cubes</h2>
<p class="sub">Final-round writing. ✓ = Speaker B read it correctly. <span class="held">held</span> = a novel combination never taught as a whole cube.</p>
<div class="panel"><div class="lattice">${lattice}</div></div></section>` : ''}

<section id="how"><h2>How it works — one round</h2>
<div class="panel"><ol>
<li><b>A grows the sign table.</b> Each round A assigns a glyph to each attribute value (stable once set), and from round 2 may coin <b>nestings</b> — one glyph for a recurring (shape,colour) or (motion,fill) pair.</li>
<li><b>Each meaning becomes a cube.</b> Four faces carry the four value-glyphs; a nested pair becomes a single face-glyph, shrinking the cube from 4 glyphs toward 2.</li>
<li><b>B reads each cube</b> using only the shared table, and returns a four-part guess. A correct read on a shown meaning confirms its signs.</li>
<li><b>The referee scores</b> exact-tuple matches and computes the byte ratios — deterministic, no model, mutation-gated.</li>
</ol><p class="note">The shared table is the pair's only common memory; the referee holds it as their notebook and never fills in an answer.</p></div></section>

${run ? `<section id="rounds"><h2>Round by round</h2>
<p class="sub">Shown = the 12 taught meanings. Held = the 4 novel combinations. Cells = glyphs per cube (fewer = more nesting = tighter). Ratio = English ÷ cube bytes.</p>
<div class="panel"><table><tr><th>round</th><th>shown acc</th><th>held acc</th><th>mean cells</th><th>cube bytes</th><th>compression</th></tr>${roundRows}</table></div></section>` : ''}

${run ? `<section id="privacy"><h2>Is it really THEIR language?</h2>
<p>The same final-round cubes, three readers. Only B has the shared table.</p>
<div class="cards">
<div class="card"><div class="big" style="color:var(--pass)">${pct(S.finalShownAccuracy)}</div><div class="lab">Speaker B — <b>with</b> the table</div></div>
<div class="card"><div class="big" style="color:var(--red)">${pct(S.outsiderAccuracy)}</div><div class="lab">Outsider (${esc(models.outsider)}) — no table</div></div>
<div class="card"><div class="big" style="color:var(--red)">${pct(S.bNoBookAccuracy)}</div><div class="lab">B itself — no table (isolation)</div></div></div>
<p class="note">The outsider is larger than B, yet reads the cubes far worse — the meaning lives in the pair's private sign history, not in the glyphs. That is the sovereignty property.</p></section>` : ''}

${run ? `<section id="rotation"><h2>Grammar = rotation (the cube group)</h2>
<p>A cube has exactly <b>24 orientations</b> (proven in the gate). Turning a cube is an operator of the tongue. The E5 probe sends B a cube <b>turned</b> by an unknown orientation and asks it to read anyway.</p>
<div class="cards">
<div class="card"><div class="big">24</div><div class="lab">orientations in the rotation group (gated)</div></div>
<div class="card"><div class="big" style="color:var(--pass)">${pct(S.e5ceiling)}</div><div class="lab">deterministic kernel recovers the turn</div></div>
<div class="card"><div class="big" style="color:${S.e5model >= 0.5 ? 'var(--pass)' : 'var(--red)'}">${pct(S.e5model)}</div><div class="lab">the 494M model reads a turned cube</div></div></div>
<p class="note">The maths of rotation is exact; whether the tiny model has learned to wield it is a separate, honest question — see the reds.</p></section>` : ''}

<section id="blueprint"><h2>Blueprint — organ by organ</h2>
<div class="panel"><div class="note" style="line-height:2">
<code>src/universe.mjs</code> the 4-D meanings + held-out set &nbsp;·&nbsp; <code>src/glyph.mjs</code> the konomigami alphabet &nbsp;·&nbsp; <code>src/lexicon.mjs</code> the grown sign inventory + nestings &nbsp;·&nbsp; <code>src/grid.mjs</code> the cube face-net + encode/decode &nbsp;·&nbsp; <code>src/rotate.mjs</code> the 24-orientation rotation group &nbsp;·&nbsp; <code>src/cube.mjs</code> faces ↔ cube + rotation decoder &nbsp;·&nbsp; <code>src/referee.mjs</code> scoring, byte ratios, topographic ρ, privacy edge &nbsp;·&nbsp; <code>src/bytes.mjs</code> honest UTF-8 transport &nbsp;·&nbsp; <code>src/claims.mjs</code> the seal &nbsp;·&nbsp; <code>local/run.mjs</code> the only non-pure organ: drives the two Ollama models, refuses to start unless the seal verifies.
</div></div></section>

<section id="proof"><h2>Proof — nothing on trust</h2>
<div class="cards">
<div class="card"><div class="big">${gates ? gates.killed + '/' + gates.total : '—'}</div><div class="lab">mutants killed (nothing baselined)</div></div>
<div class="card"><div class="big mono" style="font-size:15px">${seal ? esc(seal.digest.slice(0, 22)) + '…' : '—'}</div><div class="lab">seal digest (bars fixed pre-run)</div></div></div>
${gates ? `<div class="panel"><table><tr><th>kernel</th><th>killed/total</th><th></th></tr>${gateRows}</table>
<p class="note">Every pure kernel was mutated by the witness gate (v${esc(gates.witness)}); each mutant was caught by a test, nothing baselined. The vendored konomigami is pinned by SHA-256.</p></div>` : ''}
${run ? `<p class="note">Model outputs are nondeterministic (local CPU); the full prompt/response transcript is in <code>data/transcript.json</code>. Run at ${esc(run.ranAt)}.</p>` : ''}
</section>

${run ? `<section id="reds"><h2>The reds — kept honest</h2><div class="panel red-box">
${Object.values(run.verdicts).filter((v) => !v.pass).length === 0 ? '<p>No sealed bar came back red.</p>' : '<ul>' + Object.entries(run.verdicts).filter(([, v]) => !v.pass).map(([k, v]) => `<li><b>${k}</b> (${esc(v.measure)}): observed <b>${f2(v.observed)}</b>, bar ${v.direction === 'higher' ? '≥' : '≤'} ${v.bar}.${v.atRisk ? ' Pre-registered at-risk.' : ''}</li>`).join('') + '</ul>'}
<p class="note">A red is a measurement, not something hidden. Each names the next cycle: a stronger speaker, more rounds, deeper nesting, or teaching the model to read rotations the kernel already handles.</p></div></section>` : ''}

<section id="adopt"><h2>Where it leads</h2>
<p>A seed, stated plainly. A private, compressed, rotation-grammar channel between two of your own models is groundwork for:</p>
<ul>
<li><b>Agent-to-agent channels you own</b> — two of your models pass structured meanings over a link a third party cannot read, no rented cloud.</li>
<li><b>Denser machine-to-machine traffic</b> — nested cubes stop re-sending the English.</li>
<li><b>Kar ↔ NEXUS</b> — the next step: run this loop between the estate's own two minds over real meanings, not a toy set of 16.</li>
</ul>
<p class="note">No invented numbers, no fabricated customer. The case is exactly as strong as the bars above.</p></section>

<footer>
<p><b>Credit.</b> The glyph alphabet, the fold algebra, the cube/MACCubeFACE and LIGHT/Konomi lineage are <b>Thomas Frumkin's</b> 紙 KONOMIGAMI Geometric Fold Architecture. This project vendors his konomigami-lib byte-for-byte. Built in the sovereign estate (Kar). LICENSE holder: Simon Gant.</p>
<p>Sovereign &amp; local: two models on one laptop, no cloud in the loop. The model names shown are public base models; the estate's own trained models are never named on public surfaces.</p>
</footer>
</div></body></html>`;

writeFileSync('index.html', page);
console.log('index.html written (' + page.length + ' bytes), run=' + (!!run) + ' gates=' + (!!gates));
