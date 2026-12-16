# Emergent Language — two sovereign models grow their own tongue

### ▶ LIVE: https://sjgant80-hub.github.io/emergent-language/

A bounded, pre-sealed, mutation-gated experiment. Two **local** AI models — on one laptop, **no cloud** — grow a private compressed language between themselves. Every meaning (shape, colour, motion, fill) is written as a **cube of Konomi dot-cells** (2×3 grids of ● / ○ — Thomas Frumkin's dot protocol). Speaker A (`qwen2.5:3b`) assigns each value a dot-cell and coins **nestings** that fold a face-pair into one cell; Speaker B (`qwen2.5:3b`) reads a cube back to its 4-tuple using only the shared table; an outsider model gets the same cubes but not the table.

The dot protocol, the vocabulary (`●〜┃♡△◐◯` = KON·OTO·MON·KOKORO·KOTO·KATA·MA), and the hypercube nesting law are all **Thomas Frumkin's Konomi** (see [NOTICE](NOTICE)).

## The sealed bars (hashed before any model ran) — and the result

| bar | claim | result |
|---|---|---|
| **E1** | B reads the tongue (shown set, final rounds) ≥ 0.70 | **PASS 0.75** |
| **E3** | privacy edge over a no-table outsider ≥ 0.30 | **PASS +0.67** (outsider read 0/16) |
| **E4** | reads novel held-out combinations ≥ 0.50 *(at-risk)* | **PASS 0.75** |
| **E2a** | final compression ≥ 3× English | RED 2.10× (only object rows nested) |
| **E2b** | compression grows ≥ 0.5 over rounds | RED +0.18 (grew 1.92→2.10) |
| **E5** | model reads a cube turned by an unknown rotation *(at-risk)* | RED 0.00 (kernel ceiling 0.69) |

Topographic ρ = **0.75** — the pair converged on a *systematic, compositional* code. The grown language, a real dot-cube, the round-by-round curve, and the honest reds are all on the live page.

## Run it yourself (local only)

```bash
node scripts/seal.mjs                                              # pre-register the bars (writes SEAL.json)
node scripts/gates.mjs --witness <path/to/witness.mjs>            # mutation-gate the kernels
node local/run.mjs                                                # drive the two Ollama models
node scripts/make-page.mjs                                         # rebuild index.html from the data
```

Requires Ollama on `127.0.0.1:11434` with `qwen2.5:3b` (set `B_MODEL=qwen2.5:0.5b` to try the 494M reader — it partially reads the tongue, ~3/4 faces, but rarely the exact 4-tuple: an honest capability-floor red). Nothing leaves the machine.

## Proof

- `node --test test/*.test.mjs` — the pure kernels.
- `data/gates.json` — the witness mutation gate (nothing baselined).
- `SEAL.json` — the bars, fixed before the run; `data/transcript.json` — every model prompt/response, verbatim.

Built in the sovereign estate (Kar). LICENSE holder: Simon Gant.
