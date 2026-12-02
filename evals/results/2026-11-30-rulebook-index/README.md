# Rulebook index (2026-11-30)

The runs behind [docs/index-report.md](../../../docs/index-report.md). Engine: TypeScript (`npm run engine --
index-eval`), `claude-sonnet-5-5`, json, effort low; router `claude-haiku-5-5`. Sets: `m1.json` (28 questions) and
`root-all.json` (17 questions, Root with all 8 books). Graded with `swift run bench judge`; every judge miss on the
index runs checked by hand (report §2).

- `graded/`: answers + judge (`results.jsonl`), routing per question (`index.jsonl`: router time, pages sent,
  recall). These are second runs where noted in the report: the first grading pass wiped their answers (`bench
  judge` drops records it can't decode), so they were run again, partly on a warm prompt cache. **Timings come from
  `timings/`** (first runs, cache cold as in use), except `m1-current`, `m1-index`, `root-index`, `root-index-final`.
- `timings/`: first runs' routing and timings (`index.jsonl`), no answers.
- `recall/`: offline page recall: BM25, BM25 + index topics, the Haiku and Sonnet routers (with each glossary),
  local embeddings (MiniLM, bge-small, bge-base); `perspective-ab.txt`: the rt-03 question asked repeatedly.

Strategies: `current` = today (whole PDF; Root: the oversize excerpt), `bm25-pdf` = speed report's top 4 as a
sub-PDF, `route-text` / `route-pdf` = Haiku router + text / sub-PDF, `fulltext` = whole book as text, `index` = the
engine as built (`kind: 'index'`; single books whole as text in `m1-index`, before `singleBookAsPDF` became the
default), `-nothink` = thinking off.

The indexes themselves (`evals/out/index-cache/`) are not kept: they summarise the copyrighted books.

## API cost

Computed from the recorded token usage at list prices (answers include the router's calls; the judge is Sonnet).

| Run | Questions | Answers | Judge |
|---|---|---|---|
| `timings/m1-fulltext` | 28 | $0.49 | – |
| `timings/m1-route-text` | 28 | $0.57 | – |
| `timings/m1-route-text-nothink` | 28 | $0.63 | – |
| `timings/root-bm25-pdf` | 17 | $1.09 | – |
| `timings/root-current` | 17 | $3.06 | – |
| `timings/root-route-pdf` | 17 | $1.00 | – |
| `timings/root-route-text` | 17 | $0.65 | – |
| `timings/root-route-text-nothink` | 17 | $0.67 | – |
| `graded/m1-current` | 28 | $0.91 | $0.20 |
| `graded/m1-fulltext` | 28 | $0.20 | $0.21 |
| `graded/m1-index` | 28 | $0.63 | $0.20 |
| `graded/m1-route-text` | 28 | $0.39 | $0.19 |
| `graded/root-bm25-pdf` | 17 | $0.11 | $0.17 |
| `graded/root-current` | 17 | $0.17 | $0.18 |
| `graded/root-index` | 17 | $0.75 | $0.16 |
| `graded/root-index-final` | 17 | $0.75 | $0.17 |
| `graded/root-route-pdf` | 17 | $0.71 | $0.17 |
| `graded/root-route-text` | 17 | $0.54 | $0.17 |
| **Runs above** | | **$13.06** | **$2.10** |

Also spent: building the rule indexes and glossaries for the 11 books ($0.53), the routers' offline recall (Haiku and
Sonnet, ~$1), the rt-03 repeats and smoke tests (~$2, estimated: not recorded as runs). **Total ≈ $19.** The
`graded/` re-runs ($5.6 with their judge) were only needed because the first grading pass wiped the answers; the
harness now keeps `results.raw.jsonl`, so a re-grade never needs a re-run.
