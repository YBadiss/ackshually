# A short answer with every question

Since the [one prompt for both modes](../../../docs/decisions/2027-01-02-talk-and-rules.md), every question asks for `spoken_answer`, typed or said.
Does the ruling stay right? Real calls, Sonnet 5.6, effort `low`, pages as in production (`engine run`, `spoken` on for all).

| Set | Result |
|---|---|
| Rulings, `m1.json` (28) | **28** right by hand; judge 25, and 3 "partly" |
| Setup, points in words, "I need more", French, `kinds.json` (14; the photo one skipped, photo not downloaded) | **14** |
| Short answer agrees with the verdict, read by hand (42) | **42** |
| Quotes found on their page (rulings) | 96/96 |
| Output tokens per ruling, mean | 832 (660 on 2026-12-31, without the short answer) |
| Cost per ruling, book already cached | $0.015 ($0.011) |
| Time to verdict / step 1, rulings, median | 3.0 s / 3.9 s |

- The three the judge marked down: rt-01 ("only to cancel an ambush" instead of "no, except…"), rt-03 (it calls the answer "essentially correct")
  and rt-06 ("yes, but only into a clearing your cats rule"). The rulings match the expected ones; on rt-06 it did the same on 2026-12-31.
- Cost: $1.36 of answers, and about $0.22 for the judge.
