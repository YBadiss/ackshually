# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-sonnet-5-5 (low)
model: claude-sonnet-5-5
effort: low
answer language: fr
questions: questions/root-followups-heldout.json
pages: index {"wholeTextTokens":20000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 14 (6 conversations) |
| Correct — LLM judge | 13/14 (+0 partial, 1 incorrect; 0 not judged) |
| Every quote located | 14/14 turns (52/52 quotes) |
| Step 1 median / p90 | 3.8 s / 3.9 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0543 / $0.0309, $0.0309 |
| Total answer cost (router included, judge not) | $0.573 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 1/14 (7%) / 1 |
| Quoted page in the request | 8/14 |
| Tokens: cache read / cache write / uncached input | 251550 / 112551 / 60 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| h01-t1 | 0 | correct |  | stated | 8,26,27 | ✗ (7) |  |  | 3/3 | 3.5 s | 0 | 11179 | $0.0512 |
| h01-t2 | 1 | correct |  | stated | 7,26,27,28 | ✓ |  |  | 4/4 | 3.8 s | 11179 | 4135 | $0.0255 |
| h02-t1 | 0 | incorrect |  | inferred | 5,8,9,24,32 | ✗ (4) |  |  | 4/4 | 3.5 s | 0 | 15244 | $0.0703 |
| h02-t2 | 1 | correct |  | stated | 8,17,24,31,32 | ✗ (7) |  |  | 3/3 | 3.7 s | 15244 | 5038 | $0.0276 |
| h02-t3 | 2 | correct |  | stated | 5,8,9,24,32 | ✓ |  |  | 4/4 | 3.8 s | 20282 | 583 | $0.0111 |
| h03-t1 | 0 | correct |  | stated | 6,13,20,26 | ✓ |  |  | 3/3 | 3.6 s | 0 | 8012 | $0.0376 |
| h03-t2 | 1 | correct |  | stated | 2,6,20,26,27 | ✗ (4) |  |  | 3/3 | 3.7 s | 8012 | 7609 | $0.0368 |
| h04-t1 | 0 | correct |  | stated | 2,4,6,18,22 | ✓ |  |  | 3/3 | 3.9 s | 0 | 12972 | $0.0577 |
| h04-t2 | 1 | correct |  | inferred | 2,4,6,22,24,25,40 | ✓ |  |  | 4/4 | 3.8 s | 12972 | 8624 | $0.0426 |
| h04-t3 | 2 | correct |  | inferred | 2,4,6,10,22,25,36 | ✓ |  |  | 4/4 | 3.9 s | 21596 | 4177 | $0.0262 |
| h05-t1 | 0 | correct |  | stated | 2,4,5,17,22,36,38 | ✗ (3) |  |  | 5/5 | 3.8 s | 0 | 14170 | $0.0652 |
| h05-t2 | 1 | correct |  | stated | 2,5,7,10,17,22,38 | ✓ |  |  | 3/3 | 3.9 s | 14170 | 6065 | $0.0309 |
| h06-t1 | 0 | correct |  | inferred | 11,31,40 | ✓ |  |  | 4/4 | 3.8 s | 0 | 9050 | $0.0439 |
| h06-t2 | 1 | correct |  | inferred | 11,15,17,40 | ✗ (3) | whole_pdf @3.0s |  | 5/5 | 16.4 s | 148095 | 5693 | $0.0466 |

## Notes

- **h02-t1** (The raccoon attacks my birds where I only have a roost, no warriors. Does he get a bonus?) → "Oui, s'il a le statut Hostile envers vous, 1 point par pièce retirée."
  - judge **incorrect**: Rulebook says defenseless (no warriors in clearing) gives the attacker one extra hit; the answer talks about Infamy points instead and misses the extra hit.
