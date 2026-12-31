# Engine

The answer engine, run by the server (`Server/src/engine.ts`) for every client, and the evals. It began as a port of
the Swift engine in `Core/` (json evidence mode; compared in
[evals/results/2026-11-28-engine-ts-vs-swift](../evals/results/2026-11-28-engine-ts-vs-swift/README.md)), which was
removed on 2026-12-11 ([decision](../docs/decisions/2026-12-11-remove-swift-answer-engine.md)): this is the only one.
The app keeps Core's `QuoteMatcher` (`src/match/` follows it) to place evidence that arrives without a highlight (the demo answer).

| Module | What |
|---|---|
| `src/pdf/page.ts` | The engine's whole view of a PDF page: characters, a box and font size per character, page size |
| `src/pdf/pdfium.ts` | That view from PDFium (WebAssembly, MIT): each character's box is indexed like the text, so there's no `GlyphLocator` step |
| `src/text/normalize.ts` | NFKD, case/diacritic folding, letters and digits only |
| `src/match/` | Quote → highlight: exact/fuzzy substring, layout-tolerant fragments, layout check, line rects |
| `src/retrieval/` | BM25 page index, page selection, excerpt PDF/text, headings by font size |
| `src/books/contents.ts` | Several books joined (PDFium page import; same bytes on every join), table of contents note |
| `src/answer/` | Contract, prompts, request body, SSE → incremental JSON → events, provider with page selection and full-PDF fallback, pricing |
| `src/ocr/` | Pages without a real text layer (`detect.ts`), OCR with tesseract.js (`tesseractjs.ts`; `tesseract.ts` is the native binary, for comparisons), the words written back as an invisible text layer (`textLayer.ts`), and rasterised fixtures (`rasterize.ts`) |
| `src/index/` | The rule index ([docs/index-report.md](../docs/index-report.md)): each book's page topics and figure notes (`bookIndex.ts`, Haiku reading the PDF once), each book's table-talk glossary and how several are merged, the page router and the text excerpt (`gameIndex.ts`), one JSON call (`claudeJSON.ts`). `ClaudeProvider` answers through it in the `index` page-selection mode |
| `src/indexEval.ts` | `npm run engine -- index-eval build\|recall\|run`: the index experiment (routers' recall offline, strategies live, bench-format records for `bench judge`) |
| `src/convEval.ts` | `npm run engine -- conv-eval check\|run\|judge\|report`: conversations with follow-ups, turn by turn as the server answers a session; cost, cache reads/writes, fallbacks and step 1 per turn; an `Answerer` interface for other providers ([evals/README](../evals/README.md#conversations-questionsroot-followupsjson-engine-conv-eval)) |
| `src/highlights.ts` | The one place that combines answering and highlighting into a single stream |

How a question becomes an answer, step by step: [the spec](../docs/spec/contract.html) › From a question to an answer.

Answering and highlighting are kept apart. Answering needs page *text*, for retrieval and for fixing a misnumbered
excerpt page, but no geometry. Highlighting is deterministic and makes no network calls.

## Evals

```sh
cd Engine && npm install
```

Live, graded by `bench judge` (the LLM judge in `evals/`):

```sh
ANTHROPIC_API_KEY=… npm run engine -- run [--game azul] [--id az-01] [--pages auto]   # → evals/out/<stamp>-ts-…/
(cd ../evals && swift run -c release bench judge out/<that dir>)                  # judge + report.md
```

Open-weight models through an OpenAI-compatible API (`src/answer/openai.ts`, evals only; text path, since they
don't read PDFs; [docs/open-weights-report.md](../docs/open-weights-report.md)):

```sh
ANTHROPIC_API_KEY=… OPENAI_COMPAT_API_KEY=… npm run engine -- run --provider openai --base-url https://api.fireworks.ai/inference/v1 \
  --model accounts/fireworks/models/deepseek-v4p1-flash --price 0.30,0.006,1.20 --pages index-text [--budget 3]
```

Scanned variants (OCR, #56), offline:

```sh
npm run engine -- ocr-eval      # rasterises Azul / Power Grid → evals/out/scanned/, OCR, report.md
npm run engine -- run --pdf-dir ../evals/out/scanned …   # live, with books read from there when present
```

```sh
npm test            # unit tests (no key, uses the generated fixture rulebook)
npm run typecheck
```
