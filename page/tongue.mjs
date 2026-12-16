// tongue.mjs — the LIVE, kernel-backed logic the product runs in the browser (sovereign PWA, offline).
// Self-contained (no imports) so it runs in any browser AND is mutation-gated like every other kernel.
// A customer brings a vocabulary (dimensions + values); this grows a private KONOMI dot-cell tongue,
// encodes/decodes meanings as dot-cube clusters, measures compression in Thomas's dot-field bits, and
// exports a reader/writer the customer's own agents run. The cube form matches src/cube2.mjs.
// Pure. No I/O.

// ── dot-cell: a 2x3 grid over six rings ◊β/ƒκ/Ωψ; value 0..63, R0 high bit (32). ───────────────
export const RINGS = ['◊', 'β', 'ƒ', 'κ', 'Ω', 'ψ'];
export function dotBits(value) {
  const out = [];
  for (let r = 0; r < 6; r++) out.push((value >> (5 - r)) & 1);
  return out;
}
export function dotRows(value) {
  const b = dotBits(value);
  return [[b[0], b[1]], [b[2], b[3]], [b[4], b[5]]];
}

// ── grow a systematic tongue over a normalized vocabulary {name,values} ────────────────────────
// Each value gets a distinct dot-cell (1..61); 62,63 reserved as orientation markers. Signs are
// assigned systematically (round 1 showed two models converge on exactly this kind of ordinal code);
// the proof that two models grow it independently is on the page. Nestings fold the commonest value
// pairs in the loaded meanings — BOTH rows (object = dims 0,1; movement = dims 2,3).
// Signs and nestings take cells 1..61 (62 and 63 are the orientation markers, reserved by cube2).
// A vocabulary needs <= 61 signs + nestings; beyond that is out of one cube's range (block-chaining
// is the next step). Nesting picks the first NEST_CAP DISTINCT value-pairs seen per row (deterministic).
export const CELL_MIN = 1, CELL_MAX = 61, NEST_CAP = 8;
function nestKey(a, b) { return a + '\u0001' + b; }

export function growTongue(dims, meanings) {
  const signs = {}; let cell = CELL_MIN;
  for (const d of dims) {
    signs[d.name] = {};
    for (const v of d.values) { signs[d.name][v] = cell; cell = cell + 1; }
  }
  const nests = {};
  const rows = [[0, 1], [2, 3]];
  for (const [ai, bi] of rows) {
    if (ai >= dims.length) continue;        // row absent (b = a+1, so ai>=len implies bi>=len too)
    const dA = dims[ai].name;
    const dB = bi < dims.length ? dims[bi].name : null;
    if (dB === null) continue;              // a half-row (3-dim vocab) is not nestable
    let made = 0;
    for (const m of meanings) {
      if (made >= NEST_CAP) break;
      const k = nestKey(m[dA], m[dB]);
      if (nests[k]) continue;              // already nested this exact pair
      nests[k] = { cell, dims: [dA, dB], values: [m[dA], m[dB]] };
      cell = cell + 1; made = made + 1;
    }
  }
  return { signs, nests };
}

// cube = 4 attribute faces [U,F,D,L] with both-row nesting; markers on [B,R] when oriented.
const ATTR = ['U', 'F', 'D', 'L']; const ROWS = [[0, 1], [2, 3]];
export function encodeCube(table, dims, meaning) {
  const cells = {}; // face -> cell int (only transmitted faces)
  for (const [ai, bi] of ROWS) {
    if (ai >= dims.length) continue;
    const dA = dims[ai].name;
    const dB = bi < dims.length ? dims[bi].name : null;
    const nest = dB === null ? undefined : table.nests[nestKey(meaning[dA], meaning[dB])];
    if (nest) { cells[ATTR[ai]] = nest.cell; continue; }
    cells[ATTR[ai]] = table.signs[dA][meaning[dA]];
    if (dB !== null) cells[ATTR[bi]] = table.signs[dB][meaning[dB]];
  }
  return cells;
}
export function decodeCube(table, dims, cells) {
  const out = {};
  const byNestCell = {}; for (const k in table.nests) byNestCell[table.nests[k].cell] = table.nests[k];
  const valOf = (dim, c) => { const s = table.signs[dim]; for (const v in s) if (s[v] === c) return v; return null; };
  for (const [ai, bi] of ROWS) {
    if (ai >= dims.length) continue;
    const dA = dims[ai].name, dB = bi < dims.length ? dims[bi].name : null;
    const ca = cells[ATTR[ai]];
    const nest = byNestCell[ca];
    if (nest) { out[dA] = nest.values[0]; if (dB) out[dB] = nest.values[1]; }
    else { out[dA] = valOf(dA, ca); if (dB) out[dB] = valOf(dB, cells[ATTR[bi]]); }
  }
  return out;
}
export function transmittedCount(cells) { return Object.keys(cells).length; }

/** English bytes (x8 bits) vs dot-field bits (6 per transmitted cell). */
export function bitRatio(dims, meanings, table) {
  let eng = 0, cube = 0;
  for (const m of meanings) {
    eng += new TextEncoder().encode(dims.map((d) => m[d.name]).join(' ')).length * 8;
    cube += transmittedCount(encodeCube(table, dims, m)) * 6;
  }
  return cube > 0 ? eng / cube : 0;
}

/** Export a JS reader/writer the customer's agents run (no model needed to use the tongue). */
export function exportJS(table, dims) {
  const names = dims.map((d) => d.name);
  return `// konomi-tongue.js — private agent tongue (generated). Encode/decode dot-cube messages.\n`
    + `export const TABLE = ${JSON.stringify(table)};\n`
    + `export const DIMS = ${JSON.stringify(names)};\n`
    + `const ROWS=[[0,1],[2,3]], ATTR=['U','F','D','L'];\n`
    + `function nk(a,b){return a+'\\u0001'+b;}\n`
    + `export function encode(m){const c={};for(const[ai,bi]of ROWS){if(ai>=DIMS.length)continue;const dA=DIMS[ai],dB=bi<DIMS.length?DIMS[bi]:null;const k=dB?nk(m[dA],m[dB]):null;if(k&&TABLE.nests[k]){c[ATTR[ai]]=TABLE.nests[k].cell;continue;}c[ATTR[ai]]=TABLE.signs[dA][m[dA]];if(dB)c[ATTR[bi]]=TABLE.signs[dB][m[dB]];}return c;}\n`
    + `export function decode(c){const o={},bn={};for(const k in TABLE.nests)bn[TABLE.nests[k].cell]=TABLE.nests[k];const vf=(d,x)=>{const s=TABLE.signs[d];for(const v in s)if(s[v]===x)return v;return null;};for(const[ai,bi]of ROWS){if(ai>=DIMS.length)continue;const dA=DIMS[ai],dB=bi<DIMS.length?DIMS[bi]:null;const n=bn[c[ATTR[ai]]];if(n){o[dA]=n.values[0];if(dB)o[dB]=n.values[1];}else{o[dA]=vf(dA,c[ATTR[ai]]);if(dB)o[dB]=vf(dB,c[ATTR[bi]]);}}return o;}\n`;
}
/** Export a Python reader/writer. */
export function exportPy(table, dims) {
  const names = dims.map((d) => d.name);
  return `# konomi_tongue.py - private agent tongue (generated).\nimport json\n`
    + `TABLE = json.loads(r'''${JSON.stringify(table)}''')\n`
    + `DIMS = ${JSON.stringify(names)}\nROWS=[[0,1],[2,3]]; ATTR=['U','F','D','L']\n`
    + `def _nk(a,b): return a+'\\u0001'+b\n`
    + `def encode(m):\n c={}\n for ai,bi in ROWS:\n  if ai>=len(DIMS): continue\n  dA=DIMS[ai]; dB=DIMS[bi] if bi<len(DIMS) else None\n  k=_nk(m[dA],m[dB]) if dB else None\n  if k and k in TABLE['nests']: c[ATTR[ai]]=TABLE['nests'][k]['cell']; continue\n  c[ATTR[ai]]=TABLE['signs'][dA][m[dA]]\n  if dB: c[ATTR[bi]]=TABLE['signs'][dB][m[dB]]\n return c\n`
    + `def decode(c):\n o={}; bn={TABLE['nests'][k]['cell']:TABLE['nests'][k] for k in TABLE['nests']}\n def vf(d,x):\n  for v,cc in TABLE['signs'][d].items():\n   if cc==x: return v\n  return None\n for ai,bi in ROWS:\n  if ai>=len(DIMS): continue\n  dA=DIMS[ai]; dB=DIMS[bi] if bi<len(DIMS) else None\n  n=bn.get(c.get(ATTR[ai]))\n  if n: o[dA]=n['values'][0];\n  if n and dB: o[dB]=n['values'][1]\n  if not n:\n   o[dA]=vf(dA,c.get(ATTR[ai]))\n   if dB: o[dB]=vf(dB,c.get(ATTR[bi]))\n return o\n`;
}
