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
| Questions run | 21 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 20/21 (95%) (+0 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 20/20 (100%) |
| Quotes matched on claimed page | 65/66 (98%) (+1 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 20/21 (95%) |
| Figure boxes sane (inside page, not degenerate/whole page) | 1/1 (100%) |
| Verdict time median / p90 (s) | 4.1 / 9.0 |
| Step 1 ready median / p90 (s) | 4.8 / 9.8 |
| Step 1 within 5 s | 12/21 (57%) |
| Total answer cost | $0.194 (judge extra: 65275 in / 2914 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 3 | 6.4 / 11.6 | 6.5 / 12.2 | 6.8 / 12.3 | 7.4 / 12.9 | 7.4 / 12.9 | 9.0 / 14.8 |
| warm | 17 | 3.6 / 7.2 | 3.9 / 7.5 | 4.1 / 7.7 | 4.7 / 8.4 | 4.8 / 8.4 | 7.0 / 10.3 |
| followup | 1 | 2.8 / 2.8 | 3.0 / 3.0 | 3.3 / 3.3 | 3.8 / 3.8 | 3.8 / 3.8 | 5.2 / 5.2 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 3 | 4 | 31 | 37343 | 573 | $0.0096 |
| warm | 17 | 4 | 28 | 35900 | 542 | $0.0091 |
| followup | 1 | 4 | 593 | 34643 | 383 | $0.0097 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.05 · 20 q → $0.18

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 4/4 | 12.3 | 12.9 | 14.8 | $0.0089 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 4.1 | 4.8 | 7.0 | $0.0090 |
| pg-03 | warm | ok | correct | ✓ | 3/3 | 3.5 | 4.1 | 5.6 | $0.0077 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 4.2 | 4.8 | 7.9 | $0.0102 |
| pg-05 | warm | ok | correct | ✓ | 3/3 | 4.8 | 5.6 | 8.3 | $0.0093 |
| pg-06 | followup | ok | correct | ✓ | 2/2 | 3.3 | 3.8 | 5.2 | $0.0097 |
| pg-07 | warm | ok | correct | TODO | 2/3 | 9.0 | 10.2 | 11.1 | $0.0075 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 3.6 | 4.3 | 5.8 | $0.0077 |
| rt-01 | cold | ok | correct | ✓ | 2/2 | 6.8 | 7.4 | 9.0 | $0.0105 |
| rt-02 | warm | ok | correct | ✓ | 3/3 | 6.6 | 6.9 | 10.3 | $0.0141 |
| rt-03 | warm | ok | correct | ✓ | 3/3 | 9.5 | 9.8 | 13.3 | $0.0134 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 7.7 | 8.4 | 10.0 | $0.0108 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 5.7 | 6.3 | 8.1 | $0.0112 |
| rt-06 | warm | ok | incorrect | ✓ | 3/3 | 6.6 | 7.1 | 9.9 | $0.0126 |
| az-01 | cold | ok | correct | ✓ | 5/5 | 2.7 | 3.4 | 6.8 | $0.0095 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.5 | 3.3 | 5.0 | $0.0066 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 2.8 | 3.5 | 5.2 | $0.0061 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 3.0 | 3.3 | 5.6 | $0.0079 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 3.4 | 3.8 | 5.7 | $0.0064 |
| az-06 | warm | ok | correct | ✓ | 3/3 +box | 2.9 | 3.7 | 6.1 | $0.0086 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 2.0 | 2.5 | 4.3 | $0.0060 |

## Misses

**pg-07** — Can I lend 20 Elektro to another player and have them pay me back next round?
- step 1 p.6: matched on p.12 (claimed p.6) — “Each player earns cash from the bank based on the number of cities they power”

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The assistant gets the main outcome right (cats can leave only if they rule the destination) but makes an unsupported assumption: it assumes the birds are the Eyrie and says the Eyrie rule the tied clearing, so cats are blocked from ruling the start. In the expected ruling, on a tie no one rules the starting clearing for the cats, so the cats need to rule the destination. The Eyrie branch is only relevant if you are the Eyrie. The assistant's verdict, "No, unless you rule the destination," is the right outcome. But it frames the Eyrie rule as the reason and does not note that on a plain tie nobody rules; it treats the Eyrie as ruling the tie as the premise. The rulebook does say Eyrie rule tied clearings, so this is supported. The final outcome matches: cats can leave only by ruling the destination. However, the assistant's branch is oddly phrased, and it misses that if you are the Eyrie, you can move out. That is a minor omission rather than a mistake. Overall it is close to correct but with an assumption mismatch, so partially correct is warranted.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: No, unless you rule the destination clearing instead. (stated)

