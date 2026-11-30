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
