# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: index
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
| Verdict correct — **LLM judge** | 25/28 (89%) (+1 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 27/27 (100%) |
| Quotes matched on claimed page | 88/88 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 28/28 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 2.1 / 7.5 |
| Step 1 ready median / p90 (s) | 2.6 / 8.6 |
| Step 1 within 5 s | 22/28 (79%) |
| Total answer cost | $0.625 (judge extra: 81855 in / 3754 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 28.2 / 46.6 | 28.9 / 47.1 | 28.9 / 47.1 | 29.2 / 47.7 | 29.2 / 47.7 | 30.8 / 49.1 |
| warm | 23 | 1.4 / 1.8 | 2.0 / 2.4 | 2.0 / 2.4 | 2.6 / 3.1 | 2.6 / 3.3 | 4.5 / 5.7 |
| followup | 1 | 0.8 / 0.8 | 5.1 / 5.1 | 5.5 / 5.5 | 6.0 / 6.0 | 6.0 / 6.0 | 7.0 / 7.0 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 17609 | 1756 | 480 | $0.0754 |
| warm | 23 | 4 | 26 | 20400 | 549 | $0.0076 |
| followup | 1 | 8 | 35619 | 16798 | 332 | $0.1475 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.08 · 5 q → $0.13 · 20 q → $0.33

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 4/4 | 28.9 | 29.2 | 30.8 | $0.0722 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 2.0 | 2.7 | 5.0 | $0.0078 |
| pg-03 | warm | ok | correct | ✓ | 3/3 | 1.8 | 2.3 | 3.9 | $0.0059 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.5 | 5.4 | $0.0084 |
| pg-05 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.4 | 4.2 | $0.0065 |
| pg-06 | followup | ok | correct | ✓ | 1/1 | 5.5 | 6.0 | 7.0 | $0.1475 |
| pg-07 | warm | ok | correct | TODO | 3/3 | 7.5 | 8.6 | 9.8 | $0.0095 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 2.1 | 2.7 | 4.3 | $0.0062 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 14.6 | 15.4 | 16.8 | $0.1226 |
| rt-02 | warm | ok | partially_correct | ✓ | 3/3 | 2.2 | 2.6 | 4.9 | $0.0090 |
| rt-03 | warm | ok | incorrect | ✓ | 3/3 | 2.3 | 2.7 | 4.9 | $0.0088 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 2.4 | 3.0 | 4.5 | $0.0074 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 1.3 | 1.9 | 3.5 | $0.0079 |
| rt-06 | warm | ok | incorrect | ✓ | 3/3 | 1.9 | 2.5 | 5.7 | $0.0105 |
| az-01 | cold | ok | correct | ✓ | 5/5 | 2.1 | 2.8 | 5.0 | $0.0065 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 1.6 | 2.2 | 3.9 | $0.0057 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 1.8 | 2.5 | 4.1 | $0.0053 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 2.0 | 2.3 | 4.6 | $0.0071 |
| az-05 | warm | ok | correct | ✓ | 3/3 | 2.4 | 3.3 | 4.5 | $0.0053 |
| az-06 | warm | ok | correct | ✓ | 3/3 | 6.0 | 6.8 | 8.7 | $0.0118 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 2.2 | 2.6 | 4.4 | $0.0051 |
| du-01 | cold | ok | correct | ✓ | 3/3 | 47.1 | 47.7 | 49.1 | $0.1004 |
| du-02 | warm | ok | correct | ✓ | 3/3 | 2.2 | 2.5 | 4.1 | $0.0070 |
| du-03 | warm | ok | correct | ✓ | 3/3 | 2.0 | 2.6 | 4.0 | $0.0067 |
| du-04 | warm | ok | correct | ✓ | 4/4 | 1.9 | 2.6 | 5.3 | $0.0094 |
| du-05 | warm | ok | correct | ✓ | 3/3 | 2.0 | 2.7 | 4.4 | $0.0076 |
| du-06 | warm | ok | correct | ✓ | 4/4 | 1.9 | 2.6 | 4.8 | $0.0083 |
| du-07 | warm | ok | correct | ✓ | 3/3 | 1.8 | 2.5 | 4.9 | $0.0085 |

## Misses

**rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **partially_correct**: The assistant states that nobody rules a tied clearing and that the Eyrie rule tied clearings (Lords of the Forest). But its verdict is garbled: "unless the Eyrie are tied" is imprecise, and it hinges the Eyrie exception on "if you are the Eyrie" without ever giving the plain answer for the user's situation. The expected ruling says the Eyrie rule tied clearings where they have pieces, and the assistant's reasoning does include that. The core ruling is right, but the muddled verdict and the branch-only presentation of the Eyrie exception keep this from being fully correct.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it, unless the Eyrie are tied. (stated)

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The question concerns the cats owning both clearings. The assistant says yes, but the expected ruling is no. The rulebook says you must rule the clearing you move from or the one you move to, and the 'cats own' phrasing is about the opponent. The question is about 'my guys' moving between two spots the cats own, so the player rules neither clearing and cannot move. The assistant misread this as the player ruling both, which gives the opposite outcome.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, ruling either the origin or destination is enough. (stated)

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The assistant gets the key condition backwards. The expected ruling says the Marquise can leave a tied clearing only if she rules the destination, because on a tie no one rules the starting clearing for her. The Eyrie rule it only if you are the Eyrie. The assistant instead says 'Yes, if the Eyrie are tied; they rule it, not you', which reads as permission to leave in the tied case, and it assumes the tied faction is the Eyrie rather than answering for the Marquise. Its branches (move legal if she rules the destination, otherwise not) do match the expected ruling. But the headline verdict is muddled and opens with an unconditional 'Yes', and the assistant never covers the case where the birds' tie means nobody rules the origin.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Yes, if the Eyrie are tied; they rule it, not you. (inferred)

