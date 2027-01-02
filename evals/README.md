# evals — answer-engine evals

Question sets (`questions/`), kept runs (`results/`) and the `bench` CLI. Answers come from the TypeScript engine in
`Engine/`, the one the server runs for the app: `npm run engine -- run` (a question set, one question at a time),
`conv-eval` (conversations with follow-ups) and `index-eval` (the rule index experiment). `bench` (Swift, on `Core`)
grades `engine run` output with an LLM judge and writes the report, and runs the rulebook sorter and quote matcher
sets, which test Core code the app uses.

Core's Swift answer engine (`ClaudeProvider`, `PageSelectingProvider`) and `bench run`, `bench retrieve`,
`bench engine-dump` and `compare.sh` were removed on 2026-12-11
([decision](../docs/decisions/2026-12-11-remove-swift-answer-engine.md)); runs they made stay in `results/` and
still load in `bench report` / `bench rescore`. The code is in git history before that date.

## Which evals when

Answers vary and cost money, so run the smallest set that can show the problem. The first two are graded by code (`expect` in the
question sets, `Engine/src/evalChecks.ts`): free, instant, the same every time.

| When | Run | Costs |
|---|---|---|
| A change to the prompt or the schema | `questions/kinds.json`: setting up, points told in words, "I need more", spoken, French, and plain rulings that must stay rulings | $0.60 |
| …that touches points or photos, or a new model | `questions/photos.json`: 17 questions on photos whose right answer is known. First `node evals/photos.mjs` (downloads them; they aren't in the repo) | $0.72 |
| …that touches rulings or page picking | the hard ones: `questions/root-all.json --id ra-rt-02,ra-rt-03,ra-rt-06,ra-n2,ra-n3,ra-n4,ra-n5,ra-rs-02` (table talk, 8 books), then the judge | $0.90 + judge |
| A new model, or before a big release | `questions/m1.json`, all 28, then the judge | $0.90 + judge |

**Adding a case** pays off when it can fail. 13 of the 28 M1 questions have never failed in over 20 runs; another easy ruling
teaches nothing. Worth adding: every answer a player reports as wrong (with the owner's OK), a photo from a real game night with the score the table agreed on,
and games we have no case for. Give it an `expect` when the answer is a number or a kind; keep the judge for rulings.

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
2. **API key**: `export ANTHROPIC_API_KEY=sk-ant-...`. Without it `engine run`, `bench judge` and `bench sort`
   exit with code 2 and send nothing.
3. Node 24 (`cd Engine && npm install`); for `bench`, Xcode / Swift 6, macOS 14+.

Find Online (#57) and its runner were removed on 2026-12-05 (`docs/decisions/2026-12-05-remove-find-online.md`);
its past runs stay in `results/` as history (the runner and its set are in git history before that date).

## Run

```sh
cd Engine

# 0. smoke test on the generated fake rulebook (~5 cheap questions)
npm run engine -- run --questions questions/fixture.json

# 1. the M1 set (28 questions), default: claude-sonnet-5-6, effort low, pages picked as in production
npm run engine -- run [--game azul] [--id az-01] [--model claude-opus-5-5] [--pages full|auto|index-text|text] [--repeat 3] [--old-client] [--no-spoken] [--budget 3]

# 2. grade it (LLM judge, claude-sonnet-5-5) and write report.md
cd ../evals && swift run -c release bench judge out/<that run>
```

Each run writes `evals/out/<stamp>-ts-…/`: `results.jsonl` (one record per question: timings, usage, cost, full
answer, per-quote highlight outcome; judge filled in by `bench judge`), `config.txt`, and `report.md` after judging.
Options are listed at the top of `Engine/src/run.ts`.

`bench` subcommands:

```sh
swift run bench judge out/<dir> [--questions FILE]          # grade a run's ungraded records and rewrite its report
swift run bench report out/<dir>                           # rebuild report.md from results.jsonl
swift run bench pages ../assets/rulebooks/azul.pdf         # which pages have a text layer (scans need OCR)
swift run bench match ../assets/rulebooks/azul.pdf 6 "..."  # debug one quote → highlight (fragments, coverage; --render out/x.png)
swift run bench match-set                                  # matcher regression set (fixtures/match-set.json, real PDFs; skips missing ones)
swift run bench match-set --render out/handcheck           # … plus a crop of each placement, to check by eye (git-ignored)
swift run bench rescore results/<dir> [--continuous-only]  # re-match a recorded run's quotes offline → out/rescore-<dir>/
swift run bench fixture                                    # regenerate fixtures/fake-rulebook.pdf
swift run bench sort                                       # rulebook sorter (S14) on questions/sort-set.json (Haiku, one call per scenario)
```

## What is measured

Per question (and split **cold** = first question on a PDF / **warm** = later new question, cache
read / **followup** = same session with conversation context):

- time to first token, restated question, verdict, first step-1 evidence, step 1 complete, full answer
- input / cache-write / cache-read / output tokens and USD cost (list prices in `Engine/src/answer/pricing.ts`)
- **verdict correct** — graded by an LLM judge (marked as such everywhere; spot-check `Misses`)
- **evidence page correct** — any cited page ∈ `expected_pages` (shown as TODO while those are empty)
- **highlight matched** — each quote fuzzy-matched to the PDF text layer on the cited page
  (also reports "found on another page" and "no text layer")
- figure **boxes** — sanity (inside page, not degenerate, not whole page) and IoU vs `expected_box`
- failures: timeouts, invalid/truncated output, API errors

## Evidence mode

`json`: the model writes the SPEC §3 JSON itself (quotes + optional figure `box`), enforced with structured outputs;
fields stream in contract order and are surfaced as soon as each closes. M1 also measured `citations` (Claude's
native PDF citations) with the removed Swift engine; its runs are in `results/2026-11-21-m1-opus-citations`.

## Question set format (`questions/*.json`)

```jsonc
{ "games": [ { "id": "azul", "name": "Azul", "pdf": "assets/rulebooks/azul.pdf", "pdf_match": ["azul"],
    "questions": [ {
      "id": "az-04", "question": "...", "expected_verdict": "...", "expected_confidence": "stated",
      "tags": ["figure"], "source": "URL or own",
      "expected_pages": [6],              // physical PDF pages, 1-based; [] = TODO
      "expected_quote": "...",            // optional
      "expected_box": {"x":0.1,"y":0.5,"w":0.4,"h":0.3},  // optional, figures (top-left origin)
      "follows": "az-03",                 // optional: follow-up in the same session
      "photos": ["assets/photos/azul-end.jpg"], "spoken": true, "language": "fr",  // optional: as the app sends them
      "expect": { "confidence": ["stated"], "verdict": ["\\b26\\b"], "total": 26, "steps": [3, 8] }  // optional: checked by code
} ] } ] }
```

### Several rulebooks per game (S13)

A game can list its books instead of one `pdf`. Core books are always sent; a question ticks add-ons by id.
The engine joins the books in play into one document (`Engine/src/books/contents.ts`, as the server does for the
app), with the table of contents, order of authority and not-in-play note in the prompt. A set over 22 MB is sent
as an excerpt of selected pages.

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
