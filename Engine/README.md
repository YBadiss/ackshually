# Engine (prototype)

The answer engine in TypeScript, so it can run on the server for web and Android clients. It's a port of `Core/`
(json evidence mode) and isn't wired into `Server/` or any client yet. Its job for now is to show the port gives
the same answers and highlights as Core.

| Module | What | Core equivalent |
|---|---|---|
| `src/pdf/page.ts` | The engine's whole view of a PDF page: characters, a box and font size per character, page size | (PDFKit, throughout) |
| `src/pdf/pdfium.ts` | That view from PDFium (WebAssembly, MIT): each character's box is indexed like the text, so there's no `GlyphLocator` step | `PDFPage.string`, `characterBounds` |
| `src/text/normalize.ts` | NFKD, case/diacritic folding, letters and digits only | `NormalizedText` |
| `src/match/` | Quote → highlight: exact/fuzzy substring, layout-tolerant fragments, layout check, line rects | `QuoteMatcher`, `FragmentMatcher`, `LayoutCheck` |
| `src/retrieval/` | BM25 page index, page selection, excerpt PDF/text, headings by font size | `PageRetriever`, `RulebookIndex` |
| `src/books/contents.ts` | Several books joined (PDFium page import; same bytes on every join), table of contents note | `RulebookContents`, `RulebookJoiner` |
| `src/answer/` | Contract, prompts, request body, SSE → incremental JSON → events, provider with page selection and full-PDF fallback, pricing | `Models`, `Prompts`, `ClaudeProvider`, `PageSelectingProvider`, `Streaming/`, `Pricing` |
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

```sh
npm test            # unit tests (no key, uses the generated fixture rulebook)
npm run typecheck
```
