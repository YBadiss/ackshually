# evals — answer-engine evals

The `bench` CLI runs question sets against rulebook PDFs and scores correctness, evidence, highlights, latency and cost. Same `Core` code path as the app.

Runs a question set against rulebook PDFs through the same `AckshuallyCore` code the app will use
(`ClaudeProvider` → streaming → `QuoteMatcher`) and writes a markdown report plus raw JSONL.

## Prerequisites

1. **Rulebook PDFs** in `assets/rulebooks/` (repo root). Expected names — anything containing the
   keyword also works:

   | Game | Expected file | Fallback match |
   |---|---|---|
   | Power Grid | `powergrid.pdf` | name contains `power` |
   | Root — Learning to Play | `root-learning.pdf` | contains `root` |
   | Azul | `azul.pdf` | contains `azul` |
   | Dune: Imperium | `dune-imperium.pdf` | contains `dune` |
   | Root in French, follow-ups (`root-followups.json`) | `root-fr-law.pdf` (La Loi de Root, sha256 `82a1b099…`), `root-fr-learning.pdf` (Apprendre à jouer, `30aa2094…`): the owner's uploads, copied from the server's `RULEBOOK_DIR` | – |
   | Root, several books (`root-sets.json`) | `root-law.pdf`, `root-learning.pdf`, `root-riverfolk-learning.pdf`, `root-underworld-learning.pdf`, `root-marauder-learning.pdf`, `root-homeland-learning.pdf`, `root-clockwork-law.pdf` (Leder Games' resources page) | – |

   Missing PDFs are skipped (reported as *skipped*, not failures). PDFs are git-ignored.
2. **API key**: `export ANTHROPIC_API_KEY=sk-ant-...`. Without it `bench run` exits with code 2 and
   sends nothing.
3. Xcode 16.2 / Swift 6.0.3, macOS 14+.

Find Online (#57) and its runner were removed on 2026-12-05 (`docs/decisions/2026-12-05-remove-find-online.md`);
its past runs stay in `results/` as history (the runner and its set are in git history before that date).

## Run

```sh
cd evals

# 0. smoke test on the generated fake rulebook (~5 cheap questions, ~1 minute)
swift run bench run --questions questions/fixture.json

# 1. the M1 set (28 questions), default: claude-sonnet-5-5, json evidence mode, effort low
swift run bench run

# 2. the comparison matrix (opus json / opus citations / sonnet json / haiku json)
./compare.sh
```

Each run prints progress to stderr and writes `evals/out/<stamp>-<model>-<mode>-<effort>/`:
`report.md`, `results.jsonl` (one record per question: timings, usage, cost, full answer, raw
model text, judge verdict, per-quote highlight outcome), `config.txt`.

### Useful options

| Option | Default | |
|---|---|---|
| `--model ID` | `claude-opus-5-5` | e.g. `claude-sonnet-5-5`, `claude-haiku-5-5` |
| `--mode json\|citations` | `json` | see *Evidence modes* below |
| `--effort low\|medium\|high\|xhigh\|max` | `low` | thinking depth; trades latency for accuracy |
| `--game powergrid,azul` / `--id az-04` / `--limit N` | all | subsets |
| `--judge-model ID` / `--no-judge` | `claude-sonnet-5-5` | LLM judge for verdict correctness |
| `--timeout SEC` | `120` | per question; a timeout is a failure |
| `--resume DIR` | | continue an interrupted run in `DIR` (skips questions already answered, rebuilds follow-up context) |
| `--no-schema` | | json mode without structured outputs (prompt-only JSON) |
| `--no-fallbacks` | | drop the server-side refusal fallback (`fallbacks: "default"`) if the API rejects it |
| `--base-url URL` | api.anthropic.com | proxy / mock server |
| `--pages all\|auto` | `all` | `auto` = page selection: rank pages locally (BM25) and send only the best ones (see [docs/speed-report.md](../docs/speed-report.md)) |
| `--k N` / `--neighbors N` / `--max-pages N` | `3` / `1` / none | page selection: top-ranked pages, pages either side of each, cap |
| `--excerpt pdf\|text` | `pdf` | send a sub-PDF (text + page images) or only the extracted page text |
| `--full-if-coverage X` / `--min-confidence X` | `0.75` / `0` | send the full PDF when the selection covers ≥ X of the book / scores are flat |
| `--no-page-fallback` | | don't re-ask with the full PDF when the excerpt answers `not_covered` |

Other subcommands:

```sh
swift run bench report out/<dir>                          # rebuild report.md from results.jsonl
swift run bench pages ../assets/rulebooks/azul.pdf         # which pages have a text layer (scans need OCR)
swift run bench retrieve --k 3 --neighbors 0               # offline: pages page selection would send + recall (no API)
swift run bench match ../assets/rulebooks/azul.pdf 6 "..."  # debug one quote → highlight (fragments, coverage; --render out/x.png)
swift run bench match-set                                  # matcher regression set (fixtures/match-set.json, real PDFs; skips missing ones)
swift run bench match-set --render out/handcheck           # … plus a crop of each placement, to check by eye (git-ignored)
swift run bench rescore results/<dir> [--continuous-only]  # re-match a recorded run's quotes offline → out/rescore-<dir>/
swift run bench fixture                                    # regenerate fixtures/fake-rulebook.pdf
swift run bench sort                                       # rulebook sorter (S14) on questions/sort-set.json (Haiku, one call per scenario)
swift run bench engine-dump                                # offline: Core's text layers, matches, selections, request body as JSON (compare with Engine/)
swift run bench judge out/<dir>                            # grade a run's ungraded records (e.g. made by Engine/) and rewrite its report
```

## What is measured

Per question (and split **cold** = first question on a PDF / **warm** = later new question, cache
read / **followup** = same session with conversation context):

- time to first token, restated question, verdict, first step-1 evidence, step 1 complete, full answer
- input / cache-write / cache-read / output tokens and USD cost (list prices in `Core/.../Pricing.swift`)
- **verdict correct** — graded by an LLM judge (marked as such everywhere; spot-check `Misses`)
- **evidence page correct** — any cited page ∈ `expected_pages` (shown as TODO while those are empty)
- **highlight matched** — each quote fuzzy-matched to the PDF text layer on the cited page
  (also reports "found on another page" and "no text layer")
- figure **boxes** — sanity (inside page, not degenerate, not whole page) and IoU vs `expected_box`
- failures: timeouts, invalid/truncated output, API errors

## Evidence modes

- `json` — the model writes the SPEC §3 JSON itself (quotes + optional figure `box`), enforced with
  structured outputs; fields stream in contract order and are surfaced as soon as each closes.
- `citations` — Claude's native PDF citations: the model writes `QUESTION:/VERDICT:/STEP:` lines
  and the API attaches page-located `cited_text` to each step. Quotes are extracted by the API
  rather than typed by the model; no figure boxes (citations can't be combined with structured outputs).

## Question set format (`questions/*.json`)

```jsonc
{ "games": [ { "id": "azul", "name": "Azul", "pdf": "assets/rulebooks/azul.pdf", "pdf_match": ["azul"],
    "questions": [ {
      "id": "az-04", "question": "...", "expected_verdict": "...", "expected_confidence": "stated",
      "tags": ["figure"], "source": "URL or own",
      "expected_pages": [6],              // physical PDF pages, 1-based; [] = TODO
      "expected_quote": "...",            // optional
      "expected_box": {"x":0.1,"y":0.5,"w":0.4,"h":0.3},  // optional, figures (top-left origin)
      "follows": "az-03"                  // optional: follow-up in the same session
} ] } ] }
```

### Several rulebooks per game (S13)

A game can list its books instead of one `pdf`. Core books are always sent; a question ticks add-ons by id.
The books in play are joined into one PDF (`RulebookJoiner`, same code as the app), with the table of contents,
order of authority and not-in-play note in the prompt. A joined PDF over 22 MB is sent as an excerpt of selected
pages (`PageSelectingProvider.oversizeOptions`), as in the app.

```jsonc
{ "id": "root-sets", "name": "Root",
  "books": [
    { "id": "law", "title": "Law of Root", "role": "core", "pdf": "assets/rulebooks/root-law.pdf" },
    { "id": "riverfolk", "title": "Riverfolk", "role": "add_on", "pdf": "assets/rulebooks/root-riverfolk-learning.pdf" }
  ],
  "questions": [ {
    "id": "rs-01-on", "question": "...", "expected_verdict": "...",
    "add_ons": ["riverfolk"],                                   // ticked add-ons; none = core books only
    "expected_book_pages": [{ "book": "law", "page": 11 }]      // pages of each book's own PDF
} ] }
```

The report adds a *Rulebooks sent* table (books, PDF size, excerpt or not, cited pages as "Riverfolk p.4").
Set: `questions/root-sets.json` (6 questions that need an add-on, each asked with it ticked and unticked).

### Conversations (`questions/root-followups.json`, `engine conv-eval`)

Follow-ups chain by `follows`; a chain is a conversation, asked turn by turn through the engine the way the server
answers a session (its kept history, the rule index and router, the prompt cache). Each turn has `quotes`
(`{book, page, quote}`, exact spans of the text layer: `conv-eval check` verifies them, no API calls). The judge
sees the earlier turns. Each turn records its cost, cache reads and writes, pages sent, fallback, step 1 and quotes
located (`turns.jsonl`); `report` writes `report.md`, or compares runs.

```sh
cd Engine
npm run engine -- conv-eval check                                    # every expected quote on its page
ANTHROPIC_API_KEY=… npm run engine -- conv-eval run [--model M] [--conv c01,c02] [--max-usd 5]   # → evals/out/<stamp>-conv-…/
ANTHROPIC_API_KEY=… npm run engine -- conv-eval judge ../evals/out/<run>                         # Sonnet judge, with the conversation
npm run engine -- conv-eval report ../evals/out/<run> [../evals/out/<other run>…]                # report.md; several → one table
```

An OpenAI-compatible endpoint (open-weight models, `docs/open-weights-report.md`) runs the same set with
`--answerer openai --model M --base-url URL --price IN,CACHED,OUT` and `OPENAI_COMPAT_API_KEY` (text path, no PDF
retry; the page router stays Haiku). Another answerer registers in `answerers` (`Engine/src/convEval.ts`): it gets
the same `AnswerRequest` (question, kept history, the game index) and streams back the engine's `AnswerEvent`s.
Book indexes come from `evals/out/prod-index/<sha256>.index.json` when copied from the server (the same index as
production), else from `evals/out/index-cache/` or are built (Haiku, a few cents a book).

Once the PDFs are in, fill `expected_pages` (and boxes for `az-04..06`) in `questions/m1.json`,
then re-run; until then the page metric shows TODO.

### Rulebook sorting (S14, `questions/sort-set.json`)

`bench sort` runs `RulebookSorter` (Claude Haiku, the same request the app sends through the server) on the owner's
11 rulebook PDFs plus two generated non-rulebooks (a score sheet and a player aid, made up in `SortSet.swift`), in two
scenarios: an empty library, and Root already in My Games with its Law of Root. Each file scores on its group (the
files sharing its suggested game are exactly the files of its expected game, and Root's go to the existing game in
the second scenario), its role (core / add-on) and the not-a-rulebook flag. It sends only file names, PDF titles,
page counts and the first two pages' text (≤1,500 characters each; ~4.5k input tokens for the set). Exits 1 when any
file is wrong. `ANTHROPIC_API_KEY` calls Anthropic directly; `ACKSHUALLY_DEV_TOKEN` + `--base-url` goes through the
server, as the app does (the developer token is exchanged for a session first; the server's `DEV_TOKENS` must list it).

## Results: what gets committed

- `out/` is scratch and git-ignored: every run lands there.
- Runs worth keeping are copied to `results/<date>-<label>/` (`report.md` + `results.jsonl`) and listed in
  [results/README.md](results/README.md) with one line of key numbers and what was learned.
- A run is worth keeping when it informs a decision (model choice, evidence mode, a fix) or is a new baseline.
