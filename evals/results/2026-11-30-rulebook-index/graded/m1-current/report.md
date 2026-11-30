# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: current
k: 5
model: claude-sonnet-5-5
mode: json
effort: low
questions: questions/m1.json
router: claude-haiku-5-5
judge: (bench judge)


## Summary

| Metric | Value |
|---|---|
| Questions run | 28 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 27/28 (96%) (+1 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 27/27 (100%) |
| Quotes matched on claimed page | 86/86 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 28/28 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 4.0 / 8.8 |
| Step 1 ready median / p90 (s) | 4.7 / 9.5 |
| Step 1 within 5 s | 16/28 (57%) |
| Total answer cost | $0.909 (judge extra: 81659 in / 3468 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 8.3 / 9.3 | 8.7 / 9.6 | 8.8 / 9.9 | 9.5 / 10.5 | 9.5 / 10.5 | 11.3 / 12.1 |
| warm | 23 | 3.6 / 7.8 | 3.8 / 8.2 | 4.0 / 8.4 | 4.7 / 9.0 | 4.7 / 9.0 | 7.2 / 12.2 |
| followup | 1 | 3.1 / 3.1 | 3.2 / 3.2 | 3.6 / 3.6 | 4.2 / 4.2 | 4.2 / 4.2 | 5.3 / 5.3 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 41247 | 0 | 486 | $0.1699 |
| warm | 23 | 4 | 27 | 40319 | 545 | $0.0096 |
| followup | 1 | 4 | 542 | 34643 | 322 | $0.0089 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.17 · 5 q → $0.21 · 20 q → $0.35

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 3/3 | 8.8 | 9.5 | 11.3 | $0.1436 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 4.0 | 4.7 | 7.2 | $0.0095 |
| pg-03 | warm | ok | correct | ✓ | 3/3 | 3.6 | 4.2 | 5.8 | $0.0078 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 3.2 | 3.8 | 7.3 | $0.0111 |
| pg-05 | warm | ok | correct | ✓ | 2/2 | 4.3 | 4.9 | 7.3 | $0.0088 |
| pg-06 | followup | ok | correct | ✓ | 1/1 | 3.6 | 4.2 | 5.3 | $0.0089 |
| pg-07 | warm | ok | correct | TODO | 2/2 | 6.6 | 7.0 | 9.1 | $0.0076 |
| pg-08 | warm | ok | correct | ✓ | 4/4 | 3.8 | 4.2 | 6.0 | $0.0084 |
| rt-01 | cold | ok | correct | ✓ | 2/2 | 6.5 | 7.1 | 8.3 | $0.2515 |
| rt-02 | warm | ok | correct | ✓ | 3/3 | 8.2 | 9.0 | 12.2 | $0.0133 |
| rt-03 | warm | ok | partially_correct | ✓ | 3/3 | 9.3 | 9.8 | 13.5 | $0.0140 |
| rt-04 | warm | ok | correct | ✓ | 4/4 | 7.1 | 7.8 | 9.6 | $0.0114 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 5.9 | 6.2 | 8.0 | $0.0110 |
| rt-06 | warm | ok | correct | ✓ | 3/3 | 8.4 | 8.8 | 10.9 | $0.0116 |
| az-01 | cold | ok | correct | ✓ | 5/5 | 3.9 | 4.5 | 6.9 | $0.0679 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 3.1 | 3.8 | 6.2 | $0.0067 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 2.9 | 3.6 | 5.3 | $0.0062 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 4.0 | 4.7 | 7.5 | $0.0082 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 3.0 | 3.3 | 5.1 | $0.0064 |
| az-06 | warm | ok | correct | ✓ | 3/3 | 2.7 | 3.1 | 6.4 | $0.0088 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 6.7 | 7.2 | 9.0 | $0.0060 |
| du-01 | cold | ok | correct | ✓ | 3/3 | 9.9 | 10.5 | 12.1 | $0.2164 |
| du-02 | warm | ok | correct | ✓ | 3/3 | 12.7 | 13.4 | 14.9 | $0.0099 |
| du-03 | warm | ok | correct | ✓ | 3/3 | 3.4 | 3.9 | 6.1 | $0.0113 |
| du-04 | warm | ok | correct | ✓ | 3/3 | 2.9 | 3.7 | 6.0 | $0.0112 |
| du-05 | warm | ok | correct | ✓ | 3/3 | 4.3 | 5.0 | 6.8 | $0.0103 |
| du-06 | warm | ok | correct | ✓ | 4/4 | 3.0 | 3.5 | 5.9 | $0.0113 |
| du-07 | warm | ok | correct | ✓ | 3/3 | 3.4 | 4.0 | 5.9 | $0.0105 |

## Misses

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **partially_correct**: The main verdict matches: you must rule the origin or destination, so you can't move between two cat-ruled clearings. But the assistant adds branches that the provided pages do not support. The Eyrie branch ("if you tie the cats there, you rule it") is wrong, because the rulebook says on a tie no one is ruler. The Vagabond branch (moves regardless of rule) is also not stated on these pages. These invented claims undermine an otherwise correct answer.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: No, you must rule the origin or the destination clearing. (stated)

