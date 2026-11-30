# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: fulltext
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
| Verdict correct — **LLM judge** | 25/28 (89%) (+1 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 27/27 (100%) |
| Quotes matched on claimed page | 87/87 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 28/28 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 1.9 / 2.3 |
| Step 1 ready median / p90 (s) | 2.4 / 2.8 |
| Step 1 within 5 s | 28/28 (100%) |
| Total answer cost | $0.199 (judge extra: 86334 in / 3916 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 1.5 / 1.7 | 1.7 / 1.9 | 2.1 / 2.2 | 2.3 / 2.9 | 2.3 / 2.9 | 4.3 / 4.7 |
| warm | 23 | 1.4 / 1.8 | 1.6 / 2.1 | 1.9 / 2.3 | 2.5 / 2.8 | 2.5 / 2.8 | 4.4 / 6.0 |
| followup | 1 | 0.8 / 0.8 | 1.2 / 1.2 | 1.5 / 1.5 | 1.9 / 1.9 | 1.9 / 1.9 | 3.6 / 3.6 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 0 | 18659 | 463 | $0.0065 |
| warm | 23 | 4 | 0 | 18224 | 532 | $0.0072 |
| followup | 1 | 4 | 599 | 16373 | 397 | $0.0080 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.04 · 20 q → $0.14

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 3/3 | 2.1 | 2.3 | 3.8 | $0.0060 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 2.0 | 2.5 | 4.9 | $0.0069 |
| pg-03 | warm | ok | correct | ✓ | 4/4 | 1.6 | 2.3 | 4.9 | $0.0080 |
| pg-04 | warm | ok | correct | ✓ | 4/4 | 2.3 | 2.8 | 7.0 | $0.0104 |
| pg-05 | warm | ok | correct | ✓ | 3/3 | 1.3 | 2.0 | 4.9 | $0.0075 |
| pg-06 | followup | ok | correct | ✓ | 2/2 | 1.5 | 1.9 | 3.6 | $0.0080 |
| pg-07 | warm | ok | correct | TODO | 2/2 | 1.8 | 2.4 | 4.0 | $0.0055 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.7 | 4.3 | $0.0062 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 1.4 | 2.0 | 3.6 | $0.0071 |
| rt-02 | warm | ok | correct | ✓ | 4/4 | 1.7 | 2.3 | 5.6 | $0.0107 |
| rt-03 | warm | ok | incorrect | ✓ | 3/3 | 2.3 | 2.8 | 4.2 | $0.0071 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 2.3 | 2.8 | 4.4 | $0.0072 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 1.8 | 2.2 | 3.9 | $0.0076 |
| rt-06 | warm | ok | partially_correct | ✓ | 4/4 | 2.0 | 2.5 | 6.5 | $0.0103 |
| az-01 | cold | ok | correct | ✓ | 3/3 | 1.8 | 2.3 | 4.3 | $0.0056 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.1 | 2.9 | 4.7 | $0.0054 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 1.6 | 2.1 | 3.8 | $0.0052 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 1.5 | 2.2 | 4.9 | $0.0070 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 1.9 | 2.5 | 4.4 | $0.0060 |
| az-06 | warm | ok | incorrect | ✓ | 3/3 | 2.2 | 2.8 | 5.1 | $0.0062 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 1.1 | 1.6 | 3.0 | $0.0047 |
| du-01 | cold | ok | correct | ✓ | 3/3 | 2.2 | 2.9 | 4.7 | $0.0072 |
| du-02 | warm | ok | correct | ✓ | 2/2 | 2.0 | 2.6 | 4.2 | $0.0066 |
| du-03 | warm | ok | correct | ✓ | 3/3 | 1.2 | 1.7 | 3.1 | $0.0065 |
| du-04 | warm | ok | correct | ✓ | 3/3 | 1.6 | 2.3 | 4.1 | $0.0071 |
| du-05 | warm | ok | correct | ✓ | 3/3 | 1.2 | 1.8 | 3.5 | $0.0072 |
| du-06 | warm | ok | correct | ✓ | 3/3 | 3.0 | 3.7 | 6.0 | $0.0073 |
| du-07 | warm | ok | correct | ✓ | 3/3 | 1.9 | 2.7 | 5.4 | $0.0081 |

## Misses

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The question is about moving between two clearings the cats own (rule). The expected ruling is No, but the assistant says Yes. The assistant's quoted rule is that ruling either clearing is enough, but the expected answer treats the mover as not the cats, so the guys cannot move unless the mover rules one of the clearings. The assistant also answered from the Marquise's perspective, assuming the mover is the cats, which contradicts the situation asked (the asker's warriors, not the cats'). The outcome is the opposite of the expected one.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, she can move between two clearings she rules. (stated)

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **partially_correct**: The assistant gets the core outcome right: the cats can move only if they rule the destination clearing, because the Eyrie rule the tied origin through Lords of the Forest. But it frames this as an assumption that the tied faction is the Eyrie. The expected ruling says that on a tie no one rules the starting clearing, so the cats can leave only by ruling the destination, with the Eyrie-as-mover case as a branch. The assistant also says the Marquise 'does not rule' the tied clearing, which is true, but it is unclear on the general tie rule. In steps 2 and 4 it blends the Eyrie assumption with the general case. It treats the Eyrie as always ruling the tie, which is only true when the tied birds are the Eyrie, and the question says 'birds', which probably means the Eyrie, so that is fine. The ruling does not clearly state that on a tie no one rules the origin. The core answer is right, but the framing is shaky and the branch structure is muddled.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Yes, if she rules the destination clearing. (inferred)

**az-06** — I've got 8 tiles that have to go on my floor line. What's the penalty?
- judge **incorrect**: The expected ruling is a stated one: 7 spaces, penalties -1,-1,-2,-2,-2,-3,-3 for a maximum of -14, with the 8th tile going to the box lid at no extra cost. The assistant said "not covered" and gave no definite penalty. It did mention the 7 spaces, the standard values and the lid rule, but only as outside assumptions, and it said the total cannot be derived. The pages do support the lid rule, and the 4 tiles plus marker costing 8 example is consistent with the standard values, but the assistant never committed to -14. Its not_covered verdict conflicts with the expected stated answer, so it is incorrect.
  - expected: The floor line has 7 spaces (−1, −1, −2, −2, −2, −3, −3) for a maximum of −14; the 8th tile goes to the box lid with no extra penalty.
  - got: Not covered: the rulebook doesn't list per-space penalties in text. (not_covered)

