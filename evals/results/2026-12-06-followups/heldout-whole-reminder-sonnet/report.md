# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-sonnet-5-5 (low)
model: claude-sonnet-5-5
effort: low
answer language: fr
questions: questions/root-followups-heldout.json
pages: index {"wholeTextTokens":60000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"widerRetryPages":0,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 14 (6 conversations) |
| Correct — LLM judge | 14/14 (+0 partial, 0 incorrect; 0 not judged) |
| Correct — after hand check | 12/14 (+2 partial, 0 incorrect) |
| Every quote located | 14/14 turns (51/51 quotes) |
| Step 1 median / p90 | 2.7 s / 3.1 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0157 / $0.0176, $0.0177 |
| Total answer cost (router included, judge not) | $0.235 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 0/14 (0%) / 0 |
| Quoted page in the request | 14/14 |
| Tokens: cache read / cache write / uncached input | 1113635 / 7097 / 56 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| h01-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 2.7 s | 79382 | 104 | $0.0174 |
| h01-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.2 s | 79486 | 992 | $0.0185 |
| h02-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 3.0 s | 79382 | 88 | $0.0155 |
| h02-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 3.1 s | 79470 | 835 | $0.0183 |
| h02-t3 | 2 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 3.2 s | 80305 | 779 | $0.0177 |
| h03-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 3.0 s | 79382 | 70 | $0.0135 |
| h03-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.5 s | 79452 | 639 | $0.0159 |
| h04-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 2.6 s | 79382 | 76 | $0.0148 |
| h04-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.6 s | 79458 | 772 | $0.0169 |
| h04-t3 | 2 | correct |  | inferred | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.6 s | 80230 | 709 | $0.0166 |
| h05-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 5/5 | 2.7 s | 79382 | 101 | $0.0165 |
| h05-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.5 s | 79483 | 917 | $0.0173 |
| h06-t1 | 0 | correct | partially_correct | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 2.8 s | 79382 | 77 | $0.0165 |
| h06-t2 | 1 | correct | partially_correct | inferred | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 3.0 s | 79459 | 938 | $0.0198 |

## Notes

- **h06-t1** (Si j'achète les bateaux aux loutres, je peux me déplacer par la rivière ?) → "Oui, les rivières comptent comme des chemins jusqu'à la fin de votre tour."
  - hand **partially_correct**: A branch says the Vagabond cannot buy Riverboats; only mercenaries are barred (the judge passed it)
- **h06-t2** (Même sans contrôler ni le départ ni l'arrivée ?) → "Non, vous devez toujours contrôler le départ ou l'arrivée."
  - hand **partially_correct**: Same wrong branch
