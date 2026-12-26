# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-haiku-5-5 (low) → claude-sonnet-5-5 on not_covered/inferred/quote
model: claude-haiku-5-5
effort: low
answer language: fr
questions: questions/root-followups-heldout.json
pages: index {"wholeTextTokens":60000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"widerRetryPages":0,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 14 (6 conversations) |
| Correct — LLM judge | 12/14 (+0 partial, 2 incorrect; 0 not judged) |
| Every quote located | 14/14 turns (49/49 quotes) |
| Step 1 median / p90 | 7.3 s / 10.2 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0018 / $0.0063, $0.0020 |
| Total answer cost (router included, judge not) | $0.061 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 0/14 (0%) / 0 |
| Escalated to the stronger model | 2/14 (14%) |
| Quoted page in the request | 14/14 |
| Tokens: cache read / cache write / uncached input | 1272477 / 9030 / 64 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| h01-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 5/5 | 10.2 s | 79382 | 104 | $0.0023 |
| h01-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 7.3 s | 79486 | 1175 | $0.0020 |
| h02-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 8.0 s | 79382 | 88 | $0.0019 |
| h02-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 4/4 | 13.3 s | 79470 | 836 | $0.0026 |
| h02-t3 | 2 | incorrect |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.2 s | 80306 | 855 | $0.0013 |
| h03-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 7.9 s | 79382 | 70 | $0.0019 |
| h03-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 1.7 s | 79452 | 646 | $0.0012 |
| h04-t1 | 0 | incorrect |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 2.0 s | 79382 | 76 | $0.0011 |
| h04-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 5.2 s | 79458 | 696 | $0.0016 |
| h04-t3 | 2 | correct |  | inferred | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  | inferred | 3/3 | 4.5 s | 159612 | 2108 | $0.0206 |
| h05-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 5/5 | 7.4 s | 79382 | 101 | $0.0019 |
| h05-t2 | 1 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 2/2 | 1.8 s | 79483 | 910 | $0.0012 |
| h06-t1 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  |  | 3/3 | 6.8 s | 79382 | 77 | $0.0018 |
| h06-t2 | 1 | correct |  | inferred | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44 | ✓ |  | inferred | 5/5 | 8.7 s | 158918 | 1288 | $0.0198 |

## Notes

- **h02-t3** (What does he lose then?) → "Il ne perd rien : sans épée intacte, il ignore les pertes."
  - judge **incorrect**: Wrong: he damages one undamaged item per hit and only ignores hits if he has no undamaged items left; the answer wrongly ties this to having no sword and says he loses nothing.
- **h04-t1** (Les oiseaux peuvent entrer dans la clairière du donjon ?) → "Non : seule la Marquise peut placer des pièces dans la clairière du Donjon."
  - judge **incorrect**: Wrongly says birds cannot enter; the rule only bars placing pieces, and moving into the Keep's clearing is allowed.
