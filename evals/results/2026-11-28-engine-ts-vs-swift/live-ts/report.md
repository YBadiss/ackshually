# Bench report

engine: TypeScript (Engine/, PDFium)
model: claude-sonnet-5-5
mode: json
effort: low
questions: questions/m1.json
pages: {"kind":"full"}
judge: (bench judge)


## Summary

| Metric | Value |
|---|---|
| Questions run | 28 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 25/28 (89%) (+3 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 27/27 (100%) |
| Quotes matched on claimed page | 90/90 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 28/28 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | 1/1 (100%) |
| Verdict time median / p90 (s) | 3.2 / 8.4 |
| Step 1 ready median / p90 (s) | 4.0 / 9.1 |
| Step 1 within 5 s | 19/28 (68%) |
| Total answer cost | $0.646 (judge extra: 86448 in / 3997 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 8.0 / 9.6 | 8.4 / 9.9 | 8.4 / 10.1 | 9.1 / 10.8 | 9.1 / 10.8 | 11.4 / 12.7 |
| warm | 23 | 2.2 / 7.8 | 2.4 / 8.2 | 2.6 / 8.2 | 3.1 / 8.8 | 3.1 / 8.8 | 5.8 / 11.1 |
| followup | 1 | 3.7 / 3.7 | 3.9 / 3.9 | 4.2 / 4.2 | 4.8 / 4.8 | 4.8 / 4.8 | 6.8 / 6.8 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 24137 | 17109 | 563 | $0.1039 |
| warm | 23 | 4 | 12 | 40334 | 549 | $0.0096 |
| followup | 1 | 4 | 450 | 34643 | 432 | $0.0096 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.10 · 5 q → $0.14 · 20 q → $0.29

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 3/3 | 10.1 | 10.8 | 12.7 | $0.1437 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 4.9 | 5.4 | 7.9 | $0.0094 |
| pg-03 | warm | ok | correct | ✓ | 4/4 | 3.2 | 4.0 | 5.8 | $0.0081 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 3.6 | 4.1 | 7.9 | $0.0118 |
| pg-05 | warm | ok | correct | ✓ | 3/3 | 3.4 | 4.0 | 5.6 | $0.0079 |
| pg-06 | followup | ok | correct | ✓ | 2/2 | 4.2 | 4.8 | 6.8 | $0.0096 |
| pg-07 | warm | ok | correct | TODO | 3/3 | 4.7 | 5.8 | 7.4 | $0.0080 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 3.6 | 4.3 | 6.0 | $0.0085 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 8.4 | 9.1 | 11.4 | $0.2535 |
| rt-02 | warm | ok | partially_correct | ✓ | 4/4 | 5.7 | 6.3 | 10.1 | $0.0149 |
| rt-03 | warm | ok | partially_correct | ✓ | 4/4 | 9.7 | 10.1 | 13.6 | $0.0143 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 9.5 | 9.9 | 11.9 | $0.0108 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 5.9 | 6.5 | 8.0 | $0.0107 |
| rt-06 | warm | ok | correct | ✓ | 3/3 | 8.2 | 8.8 | 11.1 | $0.0117 |
| az-01 | cold | ok | partially_correct | ✓ | 4/4 | 2.1 | 2.8 | 5.6 | $0.0082 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.0 | 2.7 | 4.6 | $0.0065 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.6 | 4.5 | $0.0062 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.6 | 4.4 | $0.0063 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 2.1 | 2.6 | 4.4 | $0.0066 |
| az-06 | warm | ok | correct | ✓ | 3/3 +box | 2.4 | 3.1 | 5.9 | $0.0086 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.3 | 4.0 | $0.0060 |
| du-01 | cold | ok | correct | ✓ | 3/3 | 2.3 | 3.0 | 4.7 | $0.0102 |
| du-02 | warm | ok | correct | ✓ | 2/2 | 2.4 | 3.0 | 5.1 | $0.0103 |
| du-03 | warm | ok | correct | ✓ | 4/4 | 2.6 | 3.1 | 5.0 | $0.0103 |
| du-04 | warm | ok | correct | ✓ | 3/3 | 2.1 | 2.9 | 5.4 | $0.0112 |
| du-05 | warm | ok | correct | ✓ | 3/3 | 2.1 | 2.9 | 4.8 | $0.0100 |
| du-06 | warm | ok | correct | ✓ | 4/4 | 2.3 | 2.8 | 5.9 | $0.0126 |
| du-07 | warm | ok | correct | ✓ | 3/3 | 2.5 | 3.1 | 5.0 | $0.0099 |

## Misses

**rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **partially_correct**: The assistant's core claim is right: ties mean no ruler, and the Eyrie rule tied clearings (page 12, Lords of the Forest). But the headline verdict, 'Nobody rules it, unless the Eyrie are tied', is muddled. It does not clearly say that the Eyrie rule only where they have pieces, and it leaves open who is the Eyrie. The user said 'the cats and I', so the user is not the Cats. The rule is also given only as a branch ('if You are the Eyrie') rather than a firm ruling. The extra token and Vagabond branch is supported by the pages. The assistant also says it is inferred and that the rulebook doesn't state the tie explicitly, but page 12 states it directly, so that claim is wrong.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it, unless the Eyrie are tied. (inferred)

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **partially_correct**: The core answer matches: moving requires ruling the origin or destination clearing, so you can't move between two clearings the Marquise rules. But the Eyrie tie branch is invented. The rulebook pages say that on a tie no one rules, and nothing in them says the Eyrie rule tied clearings. The Vagabond exception is supported by page 17, though it isn't relevant to a question about "my guys" moving warriors.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: No, you must rule at least one of the two clearings. (stated)

**az-01** — I'm the first to take from the center. Do I have to take the first-player tile, and does it cost me anything?
- judge **partially_correct**: The core ruling matches: you must take the marker, it goes on the leftmost free floor-line space, it counts as a floor tile that costs points, and you start the next round. But the headline verdict says it costs 1 point. That holds only if the floor line is empty, and the assistant states it as a fact and only lists the other cases as a branch. It also says other floor tiles shift to the right, which the rulebook does not say. The expected ruling says only that it costs points as a floor tile, so the fixed 1-point figure is an unsupported assumption.
  - expected: Yes: you must take it, place it on the leftmost free space of your floor line (it counts as a floor tile, so it costs points), and you start the next round.
  - got: Yes, you must take it, and it costs you 1 point. (stated)

