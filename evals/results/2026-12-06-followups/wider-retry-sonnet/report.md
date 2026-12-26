# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-sonnet-5-5 (low)
model: claude-sonnet-5-5
effort: low
answer language: fr
questions: questions/root-followups.json
pages: index {"wholeTextTokens":20000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"widerRetryPages":28,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 59 (12 conversations) |
| Correct — LLM judge | 58/59 (+1 partial, 0 incorrect; 0 not judged) |
| Correct — after hand check | 58/59 (+1 partial, 0 incorrect) |
| Every quote located | 59/59 turns (207/207 quotes) |
| Step 1 median / p90 | 3.7 s / 4.2 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0636 / $0.0285, $0.0216 |
| Total answer cost (router included, judge not) | $2.102 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 2/59 (3%) / 0 |
| Quoted page in the request | 48/59 |
| Tokens: cache read / cache write / uncached input | 832160 / 409293 / 244 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c01-t1 | 0 | correct |  | stated | 4,8,17,33,36 | ✗ (3) |  |  | 3/3 | 3.8 s | 0 | 10804 | $0.0515 |
| c01-t2 | 1 | correct | partially_correct | stated | 2,3,17,18,24 | ✓ |  |  | 4/4 | 4.1 s | 10804 | 10874 | $0.0526 |
| c01-t3 | 2 | correct |  | stated | 2,3,4,5,15,17,23,24 | ✓ |  |  | 3/3 | 3.3 s | 21678 | 9908 | $0.0470 |
| c01-t4 | 3 | correct |  | stated | 3,5,13,15,17,22,23,24 | ✓ |  |  | 3/3 | 3.6 s | 31586 | 2122 | $0.0171 |
| c01-t5 | 4 | correct |  | stated | 3,4,5,15,17,20,21,22,24 | ✓ |  |  | 4/4 | 3.6 s | 33708 | 2568 | $0.0203 |
| c02-t1 | 0 | correct |  | stated | 2,4,21 | ✓ |  |  | 4/4 | 4.2 s | 0 | 8235 | $0.0404 |
| c02-t2 | 1 | correct |  | stated | 3,4,21 | ✓ |  |  | 3/3 | 3.9 s | 8235 | 3272 | $0.0199 |
| c02-t3 | 2 | correct |  | stated | 2,4,15,20,21 | ✓ |  |  | 4/4 | 4.1 s | 11507 | 4452 | $0.0274 |
| c02-t4 | 3 | correct |  | stated | 2,4,6,20,21,26 | ✓ |  |  | 4/4 | 3.9 s | 15959 | 4859 | $0.0279 |
| c02-t5 | 4 | correct |  | stated | 2,4,6,20,21,24,26,27 | ✓ |  |  | 3/3 | 4.0 s | 20818 | 9062 | $0.0444 |
| c03-t1 | 0 | correct |  | stated | 5,22,24,25 | ✗ (6) |  |  | 4/4 | 3.3 s | 0 | 13098 | $0.0587 |
| c03-t2 | 1 | correct |  | stated | 5,7,17,24,25 | ✗ (6) |  |  | 3/3 | 3.6 s | 13098 | 4524 | $0.0253 |
| c03-t3 | 2 | correct |  | stated | 5,7,24,25 | ✗ (6) |  |  | 3/3 | 3.5 s | 17622 | 613 | $0.0098 |
| c03-t4 | 3 | correct |  | stated | 2,5,13,24,25 | ✗ (6) |  |  | 3/3 | 3.2 s | 18235 | 3430 | $0.0206 |
| c03-t5 | 4 | correct |  | stated | 1,2,5,24,25 | ✗ (6) |  |  | 3/3 | 3.7 s | 21665 | 986 | $0.0121 |
| c03-t6 | 5 | correct |  | stated | 4,5,14,17,24,25 | ✓ |  |  | 3/3 | 3.7 s | 22651 | 4620 | $0.0267 |
| c04-t1 | 0 | correct |  | stated | 9,17,29 | ✓ |  |  | 3/3 | 3.6 s | 0 | 7331 | $0.0346 |
| c04-t2 | 1 | correct |  | stated | 8,9,14,29,31,32,38 | ✓ |  |  | 5/5 | 3.8 s | 7331 | 10201 | $0.0504 |
| c04-t3 | 2 | correct |  | stated | 8,9,17,20,29,31,32 | ✓ |  |  | 4/4 | 3.6 s | 17532 | 2102 | $0.0167 |
| c04-t4 | 3 | correct |  | stated | 4,8,9,20,29,32,38 | ✓ |  |  | 5/5 | 3.8 s | 19634 | 3191 | $0.0225 |
| c04-t5 | 4 | correct |  | stated | 1,8,9,20,29,30,31,32 | ✓ |  |  | 2/2 | 3.8 s | 22825 | 4211 | $0.0247 |
| c05-t1 | 0 | correct |  | stated | 6,7,26,27 | ✓ |  |  | 4/4 | 3.9 s | 0 | 13673 | $0.0634 |
| c05-t2 | 1 | correct |  | stated | 2,6,14,18,26,27 | ✓ |  |  | 3/3 | 4.2 s | 13673 | 6731 | $0.0340 |
| c05-t3 | 2 | correct |  | stated | 2,6,7,26,27 | ✓ |  |  | 3/3 | 3.1 s | 20404 | 592 | $0.0096 |
| c05-t4 | 3 | correct |  | stated | 2,6,7,26,27 | ✓ |  |  | 3/3 | 3.6 s | 20996 | 540 | $0.0097 |
| c05-t5 | 4 | correct |  | stated | 2,6,7,8,26,27 | ✓ |  |  | 3/3 | 3.7 s | 21536 | 3292 | $0.0207 |
| c06-t1 | 0 | correct |  | stated | 14,17,21,33 | ✗ (3) |  |  | 4/4 | 3.9 s | 7499 | 0 | $0.0086 |
| c06-t2 | 1 | correct |  | stated | 3,14,17,18,33 | ✓ |  |  | 3/3 | 3.9 s | 7499 | 5200 | $0.0290 |
| c06-t3 | 2 | correct |  | stated | 3,14,17,21,33,34 | ✓ |  |  | 2/2 | 3.7 s | 12699 | 1931 | $0.0140 |
| c06-t4 | 3 | correct |  | stated | 3,14,17,33,34 | ✓ |  |  | 4/4 | 4.3 s | 14630 | 507 | $0.0110 |
| c06-t5 | 4 | correct |  | stated | 3,17,33,34,36 | ✗ (8) |  |  | 4/4 | 3.6 s | 15137 | 1616 | $0.0154 |
| c07-t1 | 0 | correct |  | stated | 2,3,4,15 | ✓ |  |  | 4/4 | 3.4 s | 0 | 12342 | $0.0561 |
| c07-t2 | 1 | correct |  | stated | 2,3,15,19 | ✓ |  |  | 3/3 | 3.4 s | 12342 | 2614 | $0.0172 |
| c07-t3 | 2 | correct |  | stated | 2,3,4,13,15,19,24 | ✗ (5,6) | wider_text @2.9s |  | 4/4 | 6.3 s | 29912 | 54613 | $0.2286 |
| c07-t4 | 3 | correct |  | stated | 2,3,4,5,6,15,19,22 | ✓ |  |  | 4/4 | 3.7 s | 19664 | 6982 | $0.0359 |
| c08-t1 | 0 | correct |  | stated | 2,11,17,40 | ✓ |  |  | 5/5 | 3.4 s | 0 | 10119 | $0.0488 |
| c08-t2 | 1 | correct |  | stated | 2,3,11,17,40 | ✓ |  |  | 4/4 | 3.2 s | 10119 | 3363 | $0.0214 |
| c08-t3 | 2 | correct |  | stated | 3,11,17,40,41 | ✓ |  |  | 3/3 | 3.1 s | 13482 | 2036 | $0.0155 |
| c08-t4 | 3 | correct |  | stated | 3,11,17,40,41 | ✓ |  |  | 3/3 | 2.9 s | 15518 | 621 | $0.0095 |
| c08-t5 | 4 | correct |  | stated | 2,3,8,11,17,40,41 | ✓ |  |  | 3/3 | 3.1 s | 16139 | 3284 | $0.0206 |
| c09-t1 | 0 | correct |  | stated | 2,37,38,39 | ✗ (10) |  |  | 3/3 | 3.8 s | 0 | 7545 | $0.0354 |
| c09-t2 | 1 | correct |  | stated | 2,10,17,20,38,39 | ✓ |  |  | 4/4 | 3.2 s | 7545 | 5706 | $0.0306 |
| c09-t3 | 2 | correct |  | stated | 2,3,10,17,38,39 | ✓ |  |  | 3/3 | 3.3 s | 13251 | 3244 | $0.0201 |
| c09-t4 | 3 | correct |  | stated | 2,3,10,17,38,39 | ✓ |  |  | 3/3 | 3.6 s | 16495 | 614 | $0.0097 |
| c09-t5 | 4 | correct |  | stated | 2,3,10,38,39 | ✓ |  |  | 4/4 | 3.3 s | 17109 | 579 | $0.0105 |
| c10-t1 | 0 | correct |  | inferred | 9,14,16,34 | ✓ | wider_text @3.1s |  | 4/4 | 6.2 s | 0 | 64660 | $0.2677 |
| c10-t2 | 1 | correct |  | stated | 16,26,34,36,40 | ✗ (4) |  |  | 2/2 | 3.4 s | 9712 | 4010 | $0.0210 |
| c10-t3 | 2 | correct |  | stated | 2,4,5,16,28,34,40 | ✓ |  |  | 4/4 | 4.5 s | 13722 | 8536 | $0.0415 |
| c11-t1 | 0 | correct |  | stated | 3,5,22,23 | ✓ |  |  | 4/4 | 4.0 s | 0 | 12508 | $0.0567 |
| c11-t2 | 1 | correct |  | stated | 4,5,17,22,23,36 | ✓ |  |  | 5/5 | 3.4 s | 12508 | 5165 | $0.0288 |
| c11-t3 | 2 | correct |  | stated | 2,3,4,5,17,18,22,23,36 | ✓ |  |  | 4/4 | 3.5 s | 17673 | 5116 | $0.0280 |
| c11-t4 | 3 | correct |  | stated | 2,3,5,15,18,22,23,36 | ✓ |  |  | 4/4 | 4.0 s | 22789 | 3393 | $0.0216 |
| c11-t5 | 4 | correct |  | stated | 2,3,4,5,15,18,22,23,24,36 | ✓ |  |  | 4/4 | 4.3 s | 26182 | 4418 | $0.0269 |
| c11-t6 | 5 | correct |  | inferred | 2,3,4,5,6,15,18,20,22,23,24,36 | ✓ |  |  | 3/3 | 3.5 s | 30600 | 4484 | $0.0268 |
| c11-t7 | 6 | correct |  | stated | 2,3,4,5,15,18,22,23,24,36 | ✓ |  |  | 5/5 | 4.0 s | 35084 | 614 | $0.0133 |
| c12-t1 | 0 | correct |  | stated | 2,3,17 | ✓ |  |  | 3/3 | 3.7 s | 0 | 8780 | $0.0414 |
| c12-t2 | 1 | correct |  | inferred | 3,4,17,20,33 | ✓ |  |  | 4/4 | 3.4 s | 8780 | 5198 | $0.0286 |
| c12-t3 | 2 | correct |  | stated | 3,4,5,12,20,22 | ✓ |  |  | 3/3 | 3.9 s | 13978 | 6617 | $0.0355 |
| c12-t4 | 3 | partially_correct | correct | stated | 2,3,4,12,13,14,22,24,26,33 | ✓ |  |  | 2/2 | 3.7 s | 20595 | 7587 | $0.0375 |

## Notes

- **c01-t2** (Et si dans la clairière d'arrivée c'est égalité avec les oiseaux ?) → "Oui, les oiseaux contrôlent l'égalité, donc les chats ne contrôlent pas l'arrivée."
  - hand **partially_correct**: Verdict says "Oui" while the steps say the move is impossible (the judge passed it)
- **c12-t4** (Can I show my hand to the birds so we plan an attack together?) → "Non, vous ne pouvez pas révéler vos cartes en main."
  - judge **partially_correct**: Says flatly 'no' but the rule allows revealing the hand if clearly asked; the answer does state that condition in step 1 yet its verdict contradicts the expected ruling.
  - hand **correct**: The rule is quoted; no one asked to see the hand
