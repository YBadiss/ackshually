# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-sonnet-5-5 (low)
model: claude-sonnet-5-5
effort: low
answer language: fr
questions: questions/root-followups.json
pages: index {"wholeTextTokens":20000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 59 (12 conversations) |
| Correct — LLM judge | 58/59 (+1 partial, 0 incorrect; 0 not judged) |
| Every quote located | 59/59 turns (199/199 quotes) |
| Step 1 median / p90 | 3.8 s / 4.3 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0480 / $0.0360, $0.0214 |
| Total answer cost (router included, judge not) | $2.267 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 2/59 (3%) / 2 |
| Quoted page in the request | 50/59 |
| Tokens: cache read / cache write / uncached input | 941851 / 449887 / 244 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c01-t1 | 0 | correct |  | stated | 3,4,17 | ✓ |  |  | 3/3 | 5.4 s | 0 | 8810 | $0.0442 |
| c01-t2 | 1 | correct |  | stated | 2,3,17,24 | ✓ |  |  | 4/4 | 4.0 s | 8810 | 6674 | $0.0356 |
| c01-t3 | 2 | correct |  | stated | 2,3,5,15,17,24 | ✓ |  |  | 3/3 | 4.1 s | 15484 | 6001 | $0.0303 |
| c01-t4 | 3 | correct |  | stated | 3,5,15,17,18,22,23,24 | ✓ |  |  | 3/3 | 4.0 s | 21485 | 7476 | $0.0378 |
| c01-t5 | 4 | correct |  | stated | 3,4,5,15,17,18,20,22,24,36 | ✓ |  |  | 3/3 | 4.1 s | 28961 | 2436 | $0.0184 |
| c02-t1 | 0 | correct |  | stated | 4,20,21 | ✓ |  |  | 4/4 | 3.8 s | 0 | 6919 | $0.0347 |
| c02-t2 | 1 | correct |  | stated | 2,4,21 | ✓ |  |  | 3/3 | 3.8 s | 6919 | 3169 | $0.0195 |
| c02-t3 | 2 | correct |  | stated | 2,4,15,20,21 | ✓ |  |  | 4/4 | 3.4 s | 10088 | 3435 | $0.0228 |
| c02-t4 | 3 | correct |  | stated | 2,4,6,20,21,26 | ✓ |  |  | 4/4 | 3.5 s | 13523 | 4811 | $0.0271 |
| c02-t5 | 4 | correct |  | stated | 2,4,6,7,8,20,21,24,26,27 | ✓ |  |  | 3/3 | 4.1 s | 18334 | 13916 | $0.0643 |
| c03-t1 | 0 | correct |  | stated | 5,7,24,25 | ✗ (6) |  |  | 3/3 | 4.2 s | 0 | 14439 | $0.0633 |
| c03-t2 | 1 | correct |  | stated | 5,7,17,24,25 | ✗ (6) |  |  | 3/3 | 3.9 s | 14439 | 2080 | $0.0159 |
| c03-t3 | 2 | correct |  | stated | 1,2,5,24,25 | ✗ (6) |  |  | 3/3 | 3.8 s | 16519 | 3355 | $0.0211 |
| c03-t4 | 3 | correct |  | stated | 5,7,24,25 | ✗ (6) |  |  | 3/3 | 4.6 s | 19874 | 629 | $0.0102 |
| c03-t5 | 4 | correct |  | stated | 5,7,24,25 | ✗ (6) |  |  | 3/3 | 4.0 s | 20503 | 596 | $0.0104 |
| c03-t6 | 5 | correct |  | stated | 5,6,17,24,25 | ✓ |  |  | 3/3 | 4.0 s | 21099 | 3437 | $0.0218 |
| c04-t1 | 0 | correct |  | stated | 9,17,29 | ✓ |  |  | 4/4 | 3.4 s | 0 | 7291 | $0.0358 |
| c04-t2 | 1 | correct |  | stated | 8,9,17,29,30,32,38 | ✓ |  |  | 6/6 | 3.7 s | 7291 | 9225 | $0.0474 |
| c04-t3 | 2 | correct |  | stated | 8,9,17,29,31,32 | ✓ |  |  | 3/3 | 3.5 s | 16516 | 3759 | $0.0231 |
| c04-t4 | 3 | correct |  | stated | 4,8,9,17,29,30,31,32,38 | ✓ |  |  | 4/4 | 3.7 s | 20275 | 3157 | $0.0207 |
| c04-t5 | 4 | correct |  | stated | 8,9,17,29,30,31,32 | ✓ |  |  | 3/3 | 3.8 s | 23432 | 608 | $0.0110 |
| c05-t1 | 0 | correct |  | stated | 6,7,26,27 | ✓ |  |  | 4/4 | 4.0 s | 0 | 13633 | $0.0629 |
| c05-t2 | 1 | correct |  | stated | 2,6,18,24,26,27 | ✓ |  |  | 3/3 | 4.3 s | 13633 | 8779 | $0.0423 |
| c05-t3 | 2 | correct |  | stated | 2,6,7,26,27 | ✓ |  |  | 3/3 | 3.5 s | 22412 | 587 | $0.0099 |
| c05-t4 | 3 | correct |  | stated | 2,6,7,26,27 | ✓ |  |  | 3/3 | 3.5 s | 22999 | 529 | $0.0098 |
| c05-t5 | 4 | correct |  | stated | 2,6,7,8,26,27 | ✓ |  |  | 3/3 | 3.4 s | 23528 | 3282 | $0.0214 |
| c06-t1 | 0 | correct |  | stated | 14,17,21,33 | ✗ (3) |  |  | 5/5 | 3.8 s | 0 | 7499 | $0.0382 |
| c06-t2 | 1 | correct |  | stated | 14,17,18,22,33 | ✗ (3) | whole_pdf @3.5s |  | 4/4 | 16.6 s | 7499 | 143810 | $0.5849 |
| c06-t3 | 2 | correct |  | stated | 3,14,17,33 | ✓ |  |  | 2/2 | 3.7 s | 11434 | 3387 | $0.0198 |
| c06-t4 | 3 | correct |  | stated | 3,14,17,33,34 | ✓ |  |  | 4/4 | 4.0 s | 14821 | 1693 | $0.0158 |
| c06-t5 | 4 | correct |  | stated | 3,8,14,17,33,34 | ✓ |  |  | 4/4 | 3.8 s | 16514 | 3499 | $0.0230 |
| c07-t1 | 0 | correct |  | stated | 2,3,15,19 | ✓ |  |  | 5/5 | 3.5 s | 0 | 11749 | $0.0546 |
| c07-t2 | 1 | correct |  | stated | 2,3,4,15,19 | ✓ |  |  | 3/3 | 3.7 s | 11749 | 3257 | $0.0193 |
| c07-t3 | 2 | correct |  | stated | 2,3,15,18,19,24 | ✗ (5,6) | whole_pdf @3.2s |  | 4/4 | 18.0 s | 154051 | 7499 | $0.0530 |
| c07-t4 | 3 | correct |  | stated | 2,3,4,5,6,15,19,22 | ✓ |  |  | 4/4 | 3.7 s | 21191 | 6987 | $0.0355 |
| c08-t1 | 0 | correct |  | stated | 2,11,17,40 | ✓ |  |  | 3/3 | 3.3 s | 0 | 10080 | $0.0455 |
| c08-t2 | 1 | correct |  | stated | 11,17,31,40 | ✓ |  |  | 3/3 | 3.8 s | 10080 | 3287 | $0.0205 |
| c08-t3 | 2 | correct |  | stated | 11,40,41 | ✓ |  |  | 3/3 | 3.4 s | 13367 | 1983 | $0.0157 |
| c08-t4 | 3 | correct |  | stated | 9,11,31,40 | ✓ |  |  | 3/3 | 3.7 s | 15350 | 3057 | $0.0193 |
| c08-t5 | 4 | correct |  | stated | 11,40,41 | ✓ |  |  | 3/3 | 3.8 s | 18407 | 558 | $0.0104 |
| c09-t1 | 0 | correct |  | stated | 2,10,38,39 | ✓ |  |  | 4/4 | 3.8 s | 0 | 9936 | $0.0451 |
| c09-t2 | 1 | correct |  | inferred | 2,4,10,17,20,32,38,39 | ✓ |  |  | 4/4 | 3.7 s | 9936 | 7021 | $0.0365 |
| c09-t3 | 2 | correct |  | stated | 2,4,6,10,17,38,39 | ✓ |  |  | 3/3 | 3.4 s | 16957 | 3588 | $0.0209 |
| c09-t4 | 3 | correct |  | stated | 2,3,4,10,17,24,38,39 | ✓ |  |  | 3/3 | 4.5 s | 20545 | 6588 | $0.0338 |
| c09-t5 | 4 | correct |  | stated | 2,4,9,10,17,24,38,39 | ✓ |  |  | 3/3 | 3.4 s | 27133 | 2959 | $0.0202 |
| c10-t1 | 0 | correct |  | inferred | 9,14,16,34,35 | ✓ |  |  | 4/4 | 3.5 s | 0 | 10351 | $0.0490 |
| c10-t2 | 1 | correct |  | stated | 2,14,16,26,34,40 | ✗ (4) |  |  | 3/3 | 3.4 s | 10351 | 5498 | $0.0281 |
| c10-t3 | 2 | correct |  | stated | 2,5,14,16,28,29,34,40 | ✓ |  |  | 3/3 | 4.0 s | 15849 | 4965 | $0.0271 |
| c11-t1 | 0 | correct |  | stated | 5,14,22,23 | ✓ |  |  | 3/3 | 3.8 s | 0 | 11610 | $0.0527 |
| c11-t2 | 1 | correct |  | stated | 2,3,4,5,22,23 | ✓ |  |  | 3/3 | 3.9 s | 11610 | 7700 | $0.0376 |
| c11-t3 | 2 | correct |  | stated | 2,3,4,5,18,22,23 | ✓ |  |  | 4/4 | 3.9 s | 19310 | 2683 | $0.0189 |
| c11-t4 | 3 | correct |  | stated | 2,3,4,5,15,18,22,23 | ✓ |  |  | 4/4 | 3.7 s | 21993 | 3410 | $0.0234 |
| c11-t5 | 4 | correct |  | stated | 2,3,5,6,14,15,18,22,23 | ✓ |  |  | 3/3 | 3.5 s | 25403 | 3576 | $0.0224 |
| c11-t6 | 5 | partially_correct |  | inferred | 2,3,4,5,6,14,15,18,22,23 | ✓ |  |  | 3/3 | 3.2 s | 28979 | 555 | $0.0109 |
| c11-t7 | 6 | correct |  | stated | 2,3,4,5,6,14,15,18,22,23,30 | ✓ |  |  | 4/4 | 3.6 s | 29534 | 3729 | $0.0242 |
| c12-t1 | 0 | correct |  | stated | 2,3,14,17,33 | ✓ |  |  | 2/2 | 3.3 s | 0 | 11305 | $0.0498 |
| c12-t2 | 1 | correct |  | stated | 3,4,17,20,33 | ✓ |  |  | 3/3 | 3.3 s | 11305 | 3961 | $0.0224 |
| c12-t3 | 2 | correct |  | stated | 3,4,20,22 | ✓ |  |  | 3/3 | 3.3 s | 15266 | 1827 | $0.0153 |
| c12-t4 | 3 | correct |  | inferred | 2,3,4,13,14,20,33 | ✓ |  |  | 2/2 | 3.8 s | 17093 | 1247 | $0.0118 |

## Notes

- **c11-t6** (Et s'ils me détruisent le donjon ?) → "Oui, sans jeton du donjon, la restriction disparaît."
  - judge **partially_correct**: Right that the token goes to the box and the restriction ends, but omits that the remover scores 1 VP.
