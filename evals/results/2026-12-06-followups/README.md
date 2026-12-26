# Follow-ups: whole books cached, wider retry, Haiku first (2026-12-06)

Sets: `root-followups.json` (12 conversations, 59 turns) and `root-followups-heldout.json` (6 conversations, 14 turns,
written after the reminder below was tuned and before any run on them), on the owner's two French Root books.
"Right" is after a hand check of every turn the judge flagged and every verdict (`hand.json`); steps of turns the judge
passed were not all re-read.

| Config | Right, 59 turns | Right, held-out 14 | Step 1 median / p90 | Follow-up, mean / median | Not-covered retries |
|---|---|---|---|---|---|
| **Today**: Sonnet, routed pages | 58 + 1 partial | 13, **1 wrong** | 3.8 / 4.3 s | $0.036 / $0.021 | 2/59 + 1/14, whole PDF |
| Sonnet, routed, wider retry + French glossary | 58 + 1 partial | – | 3.7 / 4.2 s | $0.029 / $0.022 | 2/59, 28 pages of text |
| Sonnet, whole books | 57 + 1 partial, **1 wrong** | – | 2.8 / 3.4 s | $0.017 / $0.017 | 0 |
| **Proposed**: Sonnet, whole books + reminder | 57 + 2 partial | 12 + 2 partial | **2.7 / 3.2 s** | **$0.018 / $0.017** | 0 |
| Haiku, whole books | 53 + 2 partial, **4 wrong** | – | 2.5 / 7.7 s | $0.001 | 0 |
| Haiku, routed, wider retry | 53 + 1 partial, **5 wrong** | – | 2.9 / 8.0 s | $0.002 | 3/59 |
| Haiku, then Sonnet; whole books + reminder | 55 + 3 partial, **1 wrong** | 12, **2 wrong** | 5.5 / 8.6 s | $0.002 (a cold escalation: +$0.32) | 0 |

Every quote was located in every run.

## What we learned
- **Whole books don't always cost less.** The first question writes the books to the cache (79k tokens, $0.32, against
  $0.05 routed); each later one saves $0.006, or about $0.02 counting today's retries. Measured prices: 5 questions
  $0.39 whole / $0.14 routed; 18 questions $0.62 / $0.45; one whole-PDF retry adds $0.56 to routed. The owner's 18
  answers on 2026-12-05 cost $1.44 (two retries, two history-window rewrites); about $0.65–0.70 whole (estimate). The
  runs' totals flatter whole books: twelve conversations within an hour share one write, and `whole-reminder-sonnet`
  started on a warm cache.
- **The gain is speed and no missed pages**: 1.1 s faster, no 17-second retry, no router.
- **Text loses who is acting across turns.** After "can the cats move…", "and if it's a tie with the birds?" was answered
  for the birds 4 times out of 4 with whole books. A reminder next to each follow-up's question fixed it (4 of 4).
- **Haiku's errors can't be caught by the signals we have.** Its wrong answers say "stated" and quote real text. Not
  covered, inferred and quote-not-found sent 4 of 73 turns to Sonnet, none of them one Haiku's answer was wrong on as far
  as we can tell (the dropped answers aren't kept), and the 3 wrong answers went through. On M1's single questions Haiku,
  then Sonnet gets 27/28 + 1 partial, but step 1 takes 6.6 s.
- **Better indexing is not the fix.** A glossary in French left recall where it was (quoted page sent 48/59, before
  50/59). The router always sent some page with the rule; the retries came from pages whose topics or text lacked a
  detail. Not shipped.
- **Wider retry** (28 pages of text before the PDF): $0.23–0.27 and 6 s, against $0.58 and 17 s.
- **Uncovered questions with whole books**: 6 pages as PDF, $0.12 and 6 s (2 probes).
- **The judge misses garbled verdicts** (a "Oui" over steps that say no), so check verdicts by hand.

Caveats: one run per config, one game, differences of 1–3 turns; whole books has more partials than today (4 vs 1 over 73
turns) and no wrong answer (0 vs 1). A resumed process asked c08 twice in the baseline; one copy is kept. `whole-haiku`
has 4 turns the judge skipped (graded by hand). Dropped attempts' output tokens are under-counted slightly.

Cost: about $11.70 (answers $9.60, judge $2.05, glossary $0.05).
