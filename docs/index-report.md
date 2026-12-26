# Rulebook index: where the time goes, and what fixes it

**Date:** 2026-11-30 · **Status:** built (Engine `src/index/`, Server `bookDisk.ts`) · **Verdict:** several books in play
(Root with its add-ons) now answer through a per-book rule index: step 1 **3.8 s median / 4.4 s p90**, against
7.0 / 9.1 s, at a quarter of the cost, with no accuracy loss. A single book keeps the whole-PDF path: as text it is
faster (2.7 s median) but got one question wrong every time. Decision:
[2026-11-30-rulebook-index](decisions/2026-11-30-rulebook-index.md).

Runs: [evals/results/](../evals/results/README.md) (`index-*` rows). Sets: `questions/m1.json` (28 questions, 4 single
books) and the new `questions/root-all.json` (17 questions; the owner's Root shelf: 8 books, 156 pages, 60 MB, all
in play; it adds 5 table-talk questions with faction nicknames, each checked against the PDFs).

## 1. Where the time goes today

Real use (the server's request log, 22–30 Nov): ~25 answers. Single books took 4–10 s; Root sets 12–36 s. The log
had no stages, so [#108](https://github.com/YBadiss/ackshually/pull/108) added them (`engine_events`); the table
below comes from the eval and from measuring on the droplet.

| Stage | Single book (M1) | Root, 8 books | Notes |
|---|---|---|---|
| App → server: re-upload | 0 when the server has the book | 60 MB | Books lived **in memory for 2 h** and died with every deploy (3 on 29 Nov), so almost every evening started with a re-upload. Mac → droplet: 14 MB/s; a phone on home Wi-Fi is several times slower. |
| OCR | in the background | in the background | Answers never wait for it, but the OCR'd copy is new bytes: a re-join and a cold prompt cache. |
| Join + parse (droplet, 1 vCPU) | ~0.1–3.4 s per book, at upload | **9.2 s** (2.2 join + 7.0 re-parse), 673 MB RSS | Paid on the first question of each set of books. |
| Page selection | – | 0.1–0.4 s | BM25 over 156 pages. |
| First token | 3.6 / 8.3 s | 5.6 / 7.9 s | Median / p90. Input: 35k tokens (M1) and 43k (Root's 16-page PDF excerpt). |
| **Step 1** (verdict + first evidence) | **4.7 / 9.6 s** | **7.0 / 9.1 s** | |
| Full answer | 7.2 / 12.2 s | 8.9 / 11.2 s | |
| Highlights | < 0.01 s each | < 0.01 s each | Not a factor. |
| Cost per question | $0.033 | $0.18 | Root's excerpt differs per question: no cache reuse. |

## 2. Options compared

Recall = at least one expected page among those sent. Hand-checked accuracy is out of 28 (M1) and 17 (Root).

| | Right page found M1 / Root | Step 1 median / p90 (M1 · Root) | Correct (judge, hand-checked) M1 · Root | $/q (M1 · Root) |
|---|---|---|---|---|
| Today (whole PDF; Root: 16-page excerpt) | – | 4.7 / 9.6 · 7.0 / 9.1 | **27** · 14 (3 wrong) | 0.033 · 0.18 |
| BM25 top 4, PDF excerpt (speed report) | 24/27 · 12/17 | – · 4.0 / 4.8 | – · 9 (5 not_covered: too big to fall back) | – · 0.064 |
| Embeddings (MiniLM, bge-small, bge-base; local) | 25–26/27 · 11–15/17 | offline only | – | 0 per question, but minutes of CPU per book on the droplet |
| Haiku router, text excerpt | **27/27 · 15–17/17** | 3.4 / 3.7 · 3.6 / 4.6 | 24 · 11 | 0.021 · 0.038 |
| Haiku router, PDF excerpt | same | – · 4.9 / 6.6 | – · 12 | – · 0.059 |
| Sonnet as router | 27/27 · 15/17 | +0.2 s, p90 2.0–2.3 s | – | ×15 the router's cost |
| Whole book as text (cached), single books | – | **2.7 / 6.0** | 25 (rt-03 wrong) | 0.018 |
| Thinking off (`between_tools`) | – | 3.8 / 4.9 · 3.7 / 4.8 | – | no gain |
| **Built: index path** (router + figure notes + glossary + PDF retry) | 27/27 · **17/17** | single book: today's path · **3.8 / 3.9** | single book: today's path · **13 + 2 partial (2 wrong)** | 0.033 · **0.044** |

What decided it:

- **A Haiku router reading a per-book index beats every retriever.** Each page's topics come from Haiku once; the
  router reads the game's page index plus a glossary and names the pages (~1 s, $0.0002–0.0007). BM25 misses
  table talk ("can my guys walk from a spot the cats own" lands on the faction pages that say "cats"). Embeddings
  catch paraphrase but not game facts: nothing in Root says the Lord of the Hundreds are rats.
- **The glossary must come from the model's knowledge, not the books.** Per-book drafts said "rats → Knaves"
  (each book only knows its own factions, and none shows the art). Sonnet asked directly gets every Root nickname
  right; built from its own knowledge (and the index for spelling) the router went from 13–15 to 15–17/17. Opus
  did no better.
- **Text loses what only pictures show.** Azul's floor-line penalties are printed on the board: every text-only run
  said not_covered. Fix: the book index is built from the PDF with its images, and records "figure notes" per page
  (Azul p.2: "floor line … -1, -1, -2, -2, -2, -3, -3"); they travel with the page text. A not_covered answer is
  asked again with the PDF.
- **Text misreads one kind of question.** "can my guys walk from a spot the cats own to another spot the cats also
  own?" is right 4/4 with the whole PDF and wrong 4/4 as text (single book or Root, with the glossary, with a note
  about first-person examples, at effort medium): the model decides the asker is the cats. Hence single books keep
  the PDF.
- **Final run (the code as merged, Root):** step 1 3.8 / 3.9 s (17/17 under 5 s), the right page sent 17/17, 13
  correct + 2 partial + 2 wrong against today's 14 + 3 wrong. Hand-checked: ra-rt-03 (the perspective question
  below) and ra-rt-02 (says a tie rules nobody, without the Eyrie exception) are wrong; ra-n2's wording is the
  Underworld booklet's own; ra-n4 adds an unsupported Glide branch. Today's path gets ra-rt-03, ra-rt-06 and ra-n5
  wrong.
- **Fallbacks:** sequential (the speed report's p90 problem) only after a not_covered on text, which is rare now
  (0 of 17 on Root) because the right page is almost always sent.

## 3. What was built, and when each part is computed

| When | What | Model | Cost, time | Kept |
|---|---|---|---|---|
| A book arrives (after OCR) | Page index: topics + figure notes per page, from the PDF (20 pages a call) | Haiku 5.5 | $0.002–0.08 a book (Law of Root: $0.08, 41 s); in the background | disk, `<id>.index.json` |
| Right after its page index (since 26 December 2026; before, at the first answer on a set of books) | The book's table-talk glossary ("rats" → Lord of the Hundreds, "own" → rule, "spot" → clearing) | Sonnet 5.5 | in the background (answers go without until then); books in play together have theirs merged ([decision](decisions/2026-12-26-glossary-per-book.md)) | disk, in `<id>.index.json` |
| Every book | The PDF (shrunk, OCR'd) and its OCR outcome | – | – | disk, 90 days after last use |
| Each question (several books) | Router picks ≤ 5 pages; + BM25's best 2 + pages already cited; sent as text with figure notes | Haiku 5.5, then Sonnet | ~1 s + the answer | – |
| Each question (one book) | The whole PDF, as before | Sonnet | – | – |
| On not_covered | The PDF: whole if it fits, else a 12-page excerpt | Sonnet | one more answer | – |

The joined document of several books is no longer parsed again: its pages are the books' pages, parsed once at
upload (9.2 s → the join alone).

## 4. Not done, and next

- **Single books as text** (`INDEX_WHOLE_TEXT=1`): 2.7 s median, 23/28 under 3 s, half the cost, but rt-03.
  Worth one more try at the prompt (or a sub-PDF of the routed pages for small books) before turning it on.
- **Step 1 ≤ 3 s median** is not reached with several books (3.8 s): the router's second is the difference. A
  router warm-up when the game opens, or answering from BM25's pages while the router runs, could take it off.
- **Learning the glossary from answers** (the restated question already says "the rats' boss" = "the Lord of the
  Hundreds' warlord") and a "Table talk" list on the game page: not needed for Root now, useful for games the model
  knows less well.
- Real-use stage timings are now in `engine_events` (#108): re-check medians on the owner's evenings after a week.
