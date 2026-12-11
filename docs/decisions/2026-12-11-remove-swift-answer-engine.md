# Remove Core's Swift answer engine; the TypeScript engine is the only one

**Decision:** Core's Swift answer path is removed: `ClaudeProvider` (direct Anthropic requests, SSE parsing),
`PageSelectingProvider` and page selection (`PageRetriever`, `RulebookIndex`), the prompts and request schema
(`Prompts`, `EvidenceMode`), the streaming assemblers (`IncrementalJSON`, `JSONAnswerAssembler`,
`CitationsAnswerAssembler`), `RetrievalInfo`, `AnswerRequest`'s page-selection fields, `RulebookContents.promptNote`,
`QuoteMatcher.locate`, and their tests. In `evals/`, `bench run`, `bench retrieve`, `bench engine-dump` and
`compare.sh` go with it; in `Engine/`, the Swift-vs-TypeScript comparison tools (`engine dump`, `compare`,
`compare --live`, `render-diffs`; `src/compare.ts`, `compareLive.ts`, `dump.ts`, `renderDiffs.ts`, `render.ts`).

Kept: everything the app uses from Core (`ServerEngineProvider`, `RulebookServer`, the answer and event types, the
quote matcher and `GlyphLocator` for evidence that arrives without a highlight, `RulebookJoiner` / `RulebookContents`,
`RulebookSorter`, the admin and auth clients, `ClaudeAPIError`, which every server route's errors decode to). `bench`
keeps the commands that don't answer: `judge` and `report` (they grade `npm run engine -- run` output), `rescore`,
`match`, `match-set`, `pages`, `fixture` and `sort`. `ModelPricing` moved into `bench` (its report prices retrieval
retries of old runs).

**Why:** the app has answered through the server's engine (`Engine/`, `/v1/answer`) since the TypeScript port;
only `bench run` still drove the Swift engine, and the comparison tools existed for a move that is finished
(byte-identical requests, compared 2026-11-28 in `evals/results/2026-11-28-engine-ts-vs-swift`). Two engines meant
every prompt or request change had to be made twice. About 1,500 lines of Swift engine, ~1,000 lines of its tests
and bench runner, and ~600 lines of comparison tools are gone.

**Evals now:** `npm run engine -- run` (graded by `bench judge`), `conv-eval` and `index-eval`, all on the engine the
server runs. Old Swift runs in `evals/results/` stay as history and still load in `bench report` / `bench rescore`.
The `citations` evidence mode, which only the Swift engine had, is gone with it (M1 chose `json`).

**Replaces:** the "app and evals share Core's code path" rule (CLAUDE.md, M1) and the "`bench` still runs Core's
Swift engine" note in spec §5. The server's `/v1/messages` "answers" shape (which Core's `ClaudeProvider` sent) is
unchanged here; no current client sends it.
