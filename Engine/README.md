# Engine

The answer engine in TypeScript, run by the server (`Server/src/engine.ts`) for every client. It's a port of
`Core/` (json evidence mode). Compared with Core in
[evals/results/2026-11-28-engine-ts-vs-swift](../evals/results/2026-11-28-engine-ts-vs-swift/README.md).

| Module | What | Core equivalent |
|---|---|---|
| `src/pdf/page.ts` | The engine's whole view of a PDF page: characters, a box and font size per character, page size | (PDFKit, throughout) |
| `src/pdf/pdfium.ts` | That view from PDFium (WebAssembly, MIT): each character's box is indexed like the text, so there's no `GlyphLocator` step | `PDFPage.string`, `characterBounds` |
| `src/text/normalize.ts` | NFKD, case/diacritic folding, letters and digits only | `NormalizedText` |
| `src/match/` | Quote → highlight: exact/fuzzy substring, layout-tolerant fragments, layout check, line rects | `QuoteMatcher`, `FragmentMatcher`, `LayoutCheck` |
| `src/retrieval/` | BM25 page index, page selection, excerpt PDF/text, headings by font size | `PageRetriever`, `RulebookIndex` |
| `src/books/contents.ts` | Several books joined (PDFium page import; same bytes on every join), table of contents note | `RulebookContents`, `RulebookJoiner` |
| `src/answer/` | Contract, prompts, request body, SSE → incremental JSON → events, provider with page selection and full-PDF fallback, pricing | `Models`, `Prompts`, `ClaudeProvider`, `PageSelectingProvider`, `Streaming/`, `Pricing` |
| `src/ocr/` | Pages without a real text layer (`detect.ts`), OCR with tesseract.js (`tesseractjs.ts`; `tesseract.ts` is the native binary, for comparisons), the words written back as an invisible text layer (`textLayer.ts`), and rasterised fixtures (`rasterize.ts`) | (none: Core has no OCR) |
| `src/index/` | The rule index ([docs/index-report.md](../docs/index-report.md)): each book's page topics and figure notes (`bookIndex.ts`, Haiku reading the PDF once), the game's table-talk glossary, the page router and the text excerpt (`gameIndex.ts`), one JSON call (`claudeJSON.ts`). `ClaudeProvider` answers through it in the `index` page-selection mode | (none: server only) |
| `src/indexEval.ts` | `npm run engine -- index-eval build\|recall\|run`: the index experiment (routers' recall offline, strategies live, bench-format records for `bench judge`) | – |
| `src/convEval.ts` | `npm run engine -- conv-eval check\|run\|judge\|report`: conversations with follow-ups, turn by turn as the server answers a session; cost, cache reads/writes, fallbacks and step 1 per turn; an `Answerer` interface for other providers ([evals/README](../evals/README.md#conversations-questionsroot-followupsjson-engine-conv-eval)) | – |
| `src/highlights.ts` | The one place that combines answering and highlighting into a single stream | (app's `HighlightPlacer` and bench, separately) |

Answering and highlighting are kept apart. Answering needs page *text*, for retrieval and for fixing a misnumbered
excerpt page, but no geometry. Highlighting is deterministic and makes no network calls.

## Compare with Core

```sh
cd Engine && npm install
(cd ../evals && swift run -c release bench engine-dump)   # Core's side → evals/out/engine-swift/
npm run engine -- dump                                    # this engine, same inputs → out/engine-ts/
npm run engine -- compare                                 # report → out/engine-ts/compare.md
```

Live, with the same judge as bench:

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
