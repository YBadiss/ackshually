# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: route-text
k: 6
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
| Verdict correct — **LLM judge** | 24/28 (86%) (+1 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 27/27 (100%) |
| Quotes matched on claimed page | 85/85 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 28/28 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 2.7 / 2.9 |
| Step 1 ready median / p90 (s) | 3.4 / 3.7 |
| Step 1 within 5 s | 28/28 (100%) |
| Total answer cost | $0.393 (judge extra: 77254 in / 3683 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 2.3 / 2.9 | 2.6 / 3.4 | 2.7 / 3.4 | 3.7 / 3.9 | 3.7 / 3.9 | 5.6 / 5.8 |
| warm | 23 | 2.2 / 2.6 | 2.5 / 2.8 | 2.7 / 2.9 | 3.3 / 3.6 | 3.3 / 3.6 | 5.2 / 5.9 |
| followup | 1 | 2.6 / 2.6 | 2.6 / 2.6 | 2.8 / 2.8 | 3.4 / 3.4 | 3.4 / 3.4 | 4.3 / 4.3 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 2383 | 2699 | 491 | $0.0148 |
| warm | 23 | 4 | 2235 | 3316 | 497 | $0.0143 |
| followup | 1 | 4 | 413 | 3574 | 309 | $0.0051 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.07 · 20 q → $0.28

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 3/3 | 3.4 | 3.9 | 5.6 | $0.0288 |
| pg-02 | warm | ok | correct | ✓ | 3/3 | 2.3 | 3.0 | 5.2 | $0.0061 |
| pg-03 | warm | ok | correct | ✓ | 4/4 | 2.5 | 3.2 | 4.7 | $0.0328 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 2.3 | 3.1 | 6.3 | $0.0313 |
| pg-05 | warm | ok | correct | ✓ | 2/2 | 2.3 | 3.0 | 4.7 | $0.0044 |
| pg-06 | followup | ok | correct | ✓ | 1/1 | 2.8 | 3.4 | 4.3 | $0.0051 |
| pg-07 | warm | ok | correct | TODO | 2/2 | 2.7 | 3.5 | 4.4 | $0.0308 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 3.1 | 3.7 | 4.9 | $0.0045 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 2.6 | 3.5 | 5.2 | $0.0189 |
| rt-02 | warm | ok | partially_correct | ✓ | 3/3 | 2.2 | 2.8 | 5.4 | $0.0246 |
| rt-03 | warm | ok | incorrect | ✓ | 3/3 | 2.8 | 3.4 | 5.9 | $0.0065 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 2.6 | 3.4 | 4.5 | $0.0184 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 3.1 | 3.6 | 5.3 | $0.0410 |
| rt-06 | warm | ok | incorrect | ✓ | 4/4 | 2.9 | 3.3 | 7.3 | $0.0091 |
| az-01 | cold | ok | correct | ✓ | 4/4 | 2.7 | 3.7 | 5.8 | $0.0059 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.9 | 3.6 | 5.3 | $0.0051 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 2.8 | 3.4 | 5.2 | $0.0051 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 2.4 | 3.2 | 5.2 | $0.0059 |
| az-05 | warm | ok | correct | ✓ | 3/3 | 2.8 | 3.8 | 5.4 | $0.0052 |
| az-06 | warm | ok | incorrect | ✓ | 3/3 | 2.5 | 2.8 | 4.8 | $0.0050 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 2.8 | 3.1 | 5.2 | $0.0047 |
| du-01 | cold | ok | correct | ✓ | 3/3 | 2.5 | 2.8 | 4.6 | $0.0056 |
| du-02 | warm | ok | correct | ✓ | 3/3 | 2.9 | 3.6 | 5.0 | $0.0047 |
| du-03 | warm | ok | correct | ✓ | 3/3 | 2.4 | 2.8 | 4.3 | $0.0050 |
| du-04 | warm | ok | correct | ✓ | 3/3 | 2.1 | 2.9 | 4.7 | $0.0354 |
| du-05 | warm | ok | correct | ✓ | 4/4 | 2.7 | 3.4 | 5.5 | $0.0059 |
| du-06 | warm | ok | correct | ✓ | 4/4 | 2.6 | 3.2 | 5.9 | $0.0319 |
| du-07 | warm | ok | correct | ✓ | 3/3 | 2.9 | 3.5 | 5.1 | $0.0054 |

## Misses

**rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **partially_correct**: The assistant correctly says a tie means nobody rules, but it omits the key exception: the Eyrie (Lords of the Forest) rule tied clearings where they have pieces. The user says "the cats and I", so the user could be the Eyrie, and the answer needs that exception. The extra token and pawn detail is supported by the rulebook, but it doesn't make up for the missing Eyrie exception.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it if the counts are tied, but check piece types. (inferred)

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The question asks about moving between two clearings the cats own (rule). Rule is satisfied if you rule either the origin or the destination, so as long as you are the cats and the clearings are connected by a path, the move is legal. But the question says 'my guys' walk from a spot the cats own, meaning the asker is not the cats. The expected ruling is No, because the asker rules neither clearing. The assistant assumed the user is the cats and answered Yes, which is the opposite outcome for the situation asked.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, if the two clearings are connected by a path. (stated)

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The assistant's verdict says "Yes", which is wrong as a flat answer, and it also has the Eyrie rule the tie when the question says the Cats are tied with the birds. The expected ruling is that the Cats can leave only if they rule the destination, because on a tie no one rules the origin (unless the player is the Eyrie). The assistant's branches (move only if the Cats rule the destination) are close, but its headline "Yes" contradicts the condition. It also omits the branch where the mover is the Eyrie and rules the tied clearing. The reasoning is partly right, but the verdict is misleading.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Yes, because the Eyrie rule the tie, and the Cats may move only if they rule the destination. (inferred)

**az-06** — I've got 8 tiles that have to go on my floor line. What's the penalty?
- judge **incorrect**: The expected ruling is stated: the floor line has 7 spaces (-1,-1,-2,-2,-2,-3,-3), max -14, and the 8th tile goes to the lid with no extra penalty. The assistant said the penalty is not covered and gave no number. The rulebook text does say tiles beyond the floor spaces go to the lid, but the assistant did not give the -14 outcome and instead claimed the values are unavailable, so it does not match the expected answer.
  - expected: The floor line has 7 spaces (−1, −1, −2, −2, −2, −3, −3) for a maximum of −14; the 8th tile goes to the box lid with no extra penalty.
  - got: Not covered: the floor penalty values aren't written in the text. (not_covered)

