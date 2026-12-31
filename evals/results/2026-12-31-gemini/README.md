# Gemini against Claude, job by job

Real calls, same questions, prompts and checks as [Sonnet 5.6's run](../2026-12-31-sonnet-5-6/README.md), through a local translator (`engine run --base-url`).
Gemini 4 Neon only got the hard Root rulings and some of the photos. Thinking `low` for answers, `minimal` for the small jobs. Gemini cost: $3.04.

## Answers

| Set | Sonnet 5.6 (Claude) | Helium (Gemini) | Neon (Gemini) |
|---|---|---|---|
| Rulings, `m1.json` (28) | **28** | 27: one adds a wrong exception | |
| Hard Root rulings, 8 books (8) | **8** | 7: the tie, without the Eyrie's exception | 7: same question, incomplete |
| Setup, points in words, "I need more", `kinds.json` (15) | **15** | 14: one hung for 240 s, fine when asked again | |
| Azul photos (6) | 6 | 6 | 6 |
| Harmonies photos (11) | **11** | 9: two miscounts, wrong again on a second try | 4 of 4 tried |
| Cost of these 68 questions | $3.61 | **$1.45** | |

- **Helium costs 60% less over these 68 questions**, and a third less on the plain rulings ($0.61 against $0.91 for 28, about 7 per book).
- Sonnet's next ruling on a cached book is cheaper ($0.011 against $0.022), but the first one pays for the caching (estimated at $0.15). So Sonnet only
  catches up after roughly 12 questions on the same book while it stays cached (1 hour after the last question). Most game nights won't get there.
- Gemini's automatic cache never matched on Helium or Neon. We didn't try creating a cache ourselves.
- Neon costs about $0.06 per photo question, more than Sonnet ($0.04).
- Times include sending the PDF from a home connection, so they aren't the app's speed. No clear gain for Gemini.
- Sonnet's rulings were read by hand. For Gemini, the ones the judge marked down were: it called one Neon ruling wrong and one partly right, and both are right.

## Small jobs

| Job | Claude today | Gemini | |
|---|---|---|---|
| Page index, 8 Root books | Haiku: every page, $0.065 | 3.5 Flash-Lite: 4 pages without topics, a third of the picture notes, $0.078 | Haiku better |
| Page found from that index (17 questions, Haiku picks) | 16; 17 with word search | 14; 16 with word search | Haiku better |
| Picking pages, on Haiku's index (17) | Haiku: 16; 17 with word search, 0.9 s | Flash-Lite: 17; 17 with word search, 1.1 s | same |
| Glossary, 8 books | Sonnet 5.5: 382 terms, $0.21 | Helium: 268 terms, $0.10; pages found 16, 16 with word search | Sonnet slightly better |
| Sorting files (25) | Haiku: 23, no suggestion for the two files that aren't rulebooks | Flash-Lite and Helium: 25 | Gemini slightly better |

One run each: a difference of one question is noise. One Flash-Lite index call timed out, and the retry took nearly 3 minutes.

**Conclusion:** stay on Claude for the quality (68/68 against 63/68), not for the price. Worth another look if the bill grows.
