# Emergent Language — two sovereign models grow their own tongue

### ▶ LIVE: https://sjgant80-hub.github.io/emergent-language/

A bounded, pre-sealed, mutation-gated experiment. Two **local** AI models — on one laptop, **no cloud** — grow a private compressed language between themselves: Speaker A (a `qwen2.5:3b` model) invents short glyph codes for 12 meanings and shortens them each round; Speaker B (a `qwen2.5:0.5b` model, 494M params) decodes them using only the pair's shared codebook; a third outsider model is handed the same codes but not the shared history, to test whether the tongue is really *theirs*.

The glyph alphabet is **Thomas Frumkin's KONOMIGAMI fold algebra** (vendored byte-for-byte; see [NOTICE](NOTICE)).

## The three sealed bars (hashed before any model ran)

- **E1 Accuracy** — B recovers A's exact meaning at ≥ 0.70 (chance = 1/12).
- **E2 Compression + growth** — final-round code is ≥ 3× smaller than English, **and** the ratio grows ≥ 0.5 over the run.
- **E3 Privacy** — B (with the book) beats a third outsider model (same codes, no book) by ≥ 0.30.
- *E4 (at-risk)* — B decodes 2 held-out meanings by composing learned glyph-pieces.

Verdicts, a real line of the tongue, the round-by-round curve, and the honest reds are all on the live page.

## Run it yourself (local only)

```bash
node scripts/seal.mjs                                              # pre-register the bars (writes SEAL.json)
node scripts/gates.mjs --witness <path/to/witness.mjs>            # mutation-gate the kernels
node local/run.mjs                                                # drive the two Ollama models
node scripts/make-page.mjs                                         # rebuild index.html from the data
```

Requires Ollama on `127.0.0.1:11434` with `qwen2.5:3b` and `qwen2.5:0.5b`. Nothing leaves the machine.

## Proof

- `node --test test/*.test.mjs` — the pure kernels.
- `data/gates.json` — the witness mutation gate (nothing baselined).
- `SEAL.json` — the bars, fixed before the run; `data/transcript.json` — every model prompt/response, verbatim.

Built in the sovereign estate (Kar). LICENSE holder: Simon Gant.
