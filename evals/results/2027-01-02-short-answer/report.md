# Bench report

engine: TypeScript (Engine/, PDFium)
model: claude-sonnet-5-6
mode: json
effort: low
client: knows the other kinds
spoken answer: every question
questions: questions/m1.json
pages: {"kind":"index","options":{"wholeTextTokens":110000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"widerRetryPages":28,"figurePages":6,"singleBookAsPDF":"photos"}}
judge: (bench judge)


## Summary

| Metric | Value |
|---|---|
| Questions run | 28 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 25/28 (89%) (+3 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 26/27 (96%) |
| Quotes matched on claimed page | 96/96 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 28/28 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 3.0 / 5.9 |
| Step 1 ready median / p90 (s) | 3.9 / 6.7 |
| Step 1 within 5 s | 20/28 (71%) |
| Total answer cost | $0.785 (judge extra: 90022 in / 3623 out tokens) |

## Page selection

| Metric | Value |
|---|---|
| Retrieval recall: every expected page sent | 27/27 (100%) (at least one: 27/27 (100%)) |
| Pages sent (first attempt) | 422/422 (100%); mean excerpt 15.1 pages |
| Full PDF chosen up front | 0/28 (0%)  |
| Excerpt size (attached bytes, median) | 45 KB |
| Fallback to full PDF (excerpt said not_covered) | 0/28 (0%): ; fallback started at median – s; discarded attempts cost $0.006 |
| Evidence pages remapped (model cited an excerpt position) | 1 |
| Local prepare time (rank + build excerpt), median / max | 1 / 3 ms |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 2.2 / 3.1 | 2.6 / 3.5 | 2.6 / 3.5 | 3.6 / 4.5 | 3.6 / 4.5 | 6.4 / 6.5 |
| warm | 23 | 2.7 / 4.1 | 3.0 / 5.9 | 3.0 / 5.9 | 3.9 / 6.7 | 3.9 / 6.7 | 5.6 / 8.3 |
| followup | 1 | 1.1 / 1.1 | 6.0 / 6.0 | 6.1 / 6.1 | 7.1 / 7.1 | 7.1 / 7.1 | 7.7 / 7.7 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 19247 | 2282 | 781 | $0.0850 |
| warm | 23 | 4 | 1084 | 21009 | 862 | $0.0151 |
| followup | 1 | 8 | 23301 | 19187 | 358 | $0.0987 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.09 · 5 q → $0.16 · 20 q → $0.44

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost | Sent | Recall |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 2/2 | 2.0 | 3.0 | 3.9 | $0.0823 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| pg-02 | warm | ok | correct | ✓ | 6/6 | 3.2 | 4.4 | 6.4 | $0.0115 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| pg-03 | warm | ok | correct | ✓ | 3/3 | 2.6 | 3.5 | 4.9 | $0.0096 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| pg-04 | warm | ok | correct | ✗ | 3/3 | 3.0 | 3.9 | 6.0 | $0.0113 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| pg-05 | warm | ok | correct | ✓ | 3/3 | 2.6 | 3.5 | 4.6 | $0.0087 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| pg-06 | followup | ok | correct | ✓ | 1/1 | 6.1 | 7.1 | 7.7 | $0.0987 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| pg-07 | warm | ok | correct | TODO | 3/3 | 9.0 | 10.3 | 11.6 | $0.1021 | 1,2,3,4,5,6,7,8,9,10,11,12 | – |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 2.7 | 3.6 | 4.8 | $0.0088 | 1,2,3,4,5,6,7,8,9,10,11,12 | ✓ |
| rt-01 | cold | ok | partially_correct | ✓ | 3/3 | 2.6 | 3.6 | 6.5 | $0.1357 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | ✓ |
| rt-02 | warm | ok | correct | ✓ | 3/3 | 6.1 | 7.0 | 10.0 | $0.0185 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | ✓ |
| rt-03 | warm | ok | partially_correct | ✓ | 4/4 | 5.9 | 6.7 | 8.2 | $0.0159 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | ✓ |
| rt-04 | warm | ok | correct | ✓ | 4/4 | 2.4 | 3.4 | 4.7 | $0.0104 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | ✓ |
| rt-05 | warm | ok | correct | ✓ | 5/5 | 3.7 | 4.6 | 6.8 | $0.0138 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | ✓ |
| rt-06 | warm | ok | partially_correct | ✓ | 4/4 | 4.3 | 5.1 | 7.0 | $0.0138 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | ✓ |
| az-01 | cold | ok | correct | ✓ | 5/5 | 3.5 | 4.5 | 6.4 | $0.0107 | 1,2,3,4,5,6 | ✓ |
| az-02 | warm | ok | correct | ✓ | 2/2 | 2.8 | 3.7 | 4.4 | $0.0070 | 1,2,3,4,5,6 | ✓ |
| az-03 | warm | ok | correct | ✓ | 4/4 | 2.6 | 3.4 | 4.9 | $0.0082 | 1,2,3,4,5,6 | ✓ |
| az-04 | warm | ok | correct | ✓ | 3/3 | 1.5 | 2.4 | 3.6 | $0.0064 | 1,2,3,4,5,6 | ✓ |
| az-05 | warm | ok | correct | ✓ | 4/4 | 2.3 | 3.1 | 4.7 | $0.0088 | 1,2,3,4,5,6 | ✓ |
| az-06 | warm | ok | correct | ✓ | 3/3 | 4.1 | 5.0 | 6.4 | $0.0106 | 1,2,3,4,5,6 | ✓ |
| az-07 | warm | ok | correct | ✓ | 3/3 | 3.0 | 3.9 | 5.2 | $0.0088 | 1,2,3,4,5,6 | ✓ |
| du-01 | cold | ok | correct | ✓ | 3/3 | 1.8 | 2.9 | 4.3 | $0.1115 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |
| du-02 | warm | ok | correct | ✓ | 4/4 | 2.6 | 3.4 | 5.0 | $0.0103 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |
| du-03 | warm | ok | correct | ✓ | 4/4 | 2.7 | 3.5 | 4.9 | $0.0104 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |
| du-04 | warm | ok | correct | ✓ | 3/3 | 3.6 | 4.5 | 5.6 | $0.0109 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |
| du-05 | warm | ok | correct | ✓ | 3/3 | 3.8 | 4.8 | 6.3 | $0.0126 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |
| du-06 | warm | ok | correct | ✓ | 5/5 | 4.5 | 5.4 | 8.3 | $0.0153 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |
| du-07 | warm | ok | correct | ✓ | 3/3 | 4.4 | 5.4 | 7.2 | $0.0129 | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | ✓ |

## Misses

**pg-04** — Early game: can I build a house in Berlin if my friend already has one there?
- cited pages [5, 7] don't include an expected page

**rt-01** — I'm the attacker. Can I play an ambush card?
- judge **partially_correct**: The assistant's verdict is right that the attacker can only play an ambush to cancel the defender's ambush, and the rulebook supports this. But its branches say "Yes" when the defender ambushed and "No" otherwise, and it never says plainly that the attacker cannot play an ambush of their own. The answer to the question asked is "No, not as an ambush", and the verdict and branches blur this.
  - expected: No. Only the defender may play an ambush card (matching the battle clearing, or a bird). The attacker may only play a matching ambush card to cancel the defender's ambush.
  - got: Only to cancel an ambush the defender has played. (stated)

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **partially_correct**: The core ruling is right and matches the rulebook: moving requires ruling the origin or destination clearing, so you cannot move between two cat-ruled clearings. But the assistant adds an unsupported caveat. It says the Eyrie win ties but still don't rule a clearing where the cats have more, and that is fine. However, it also assumes you are 'a faction other than the Marquise' and that the clearings are connected by a path. Those assumptions are harmless, and the bottom line is correct. The closing advice that you would need to rule one of the two clearings first is also consistent with the rulebook. Overall the answer is essentially correct, with only minor unneeded assumptions.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: No, you can't move between two cat-ruled clearings. (stated)

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **partially_correct**: The assistant gets the core rule right: you need to rule the clearing you're leaving or the one you're entering, and the Eyrie rule tied clearings. But it answers "Yes" where the expected answer is "Only if you rule the destination." It never says directly that on a tie nobody rules the starting clearing, so that clearing can't enable the move. It also doesn't frame the Eyrie as a branch for the asker, and its advice on counting pieces is muddled. The direction is right, but the answer is incomplete and awkwardly framed.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Yes, but only into a clearing your cats rule. (stated)

