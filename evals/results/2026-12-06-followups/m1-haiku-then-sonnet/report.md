# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-haiku-5-5 (low) → claude-sonnet-5-5 on not_covered/inferred/quote
model: claude-haiku-5-5
effort: low
answer language: (none)
questions: questions/m1.json
pages: index {"wholeTextTokens":20000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"widerRetryPages":0,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 28 (27 conversations) |
| Correct — LLM judge | 27/28 (+1 partial, 0 incorrect; 0 not judged) |
| Every quote located | 28/28 turns (78/78 quotes) |
| Step 1 median / p90 | 6.6 s / 10.0 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0023 / $0.1439, $0.1439 |
| Total answer cost (router included, judge not) | $0.205 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 0/28 (0%) / 0 |
| Escalated to the stronger model | 2/28 (7%) |
| Quoted page in the request | 0/0 |
| Tokens: cache read / cache write / uncached input | 996620 / 200963 / 120 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pg-01 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  |  | 3/3 | 9.8 s | 0 | 34661 | $0.0072 |
| pg-02 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  |  | 4/4 | 5.1 s | 34621 | 38 | $0.0006 |
| pg-03 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  |  | 2/2 | 4.3 s | 34621 | 21 | $0.0005 |
| pg-04 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  |  | 4/4 | 4.1 s | 34621 | 24 | $0.0007 |
| pg-05 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  |  | 2/2 | 6.7 s | 34621 | 22 | $0.0008 |
| pg-06 | 1 | correct |  | not_covered | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  | not_covered | 2/2 | 9.1 s | 34643 | 35319 | $0.1439 |
| pg-07 | 0 | correct |  | not_covered | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  | inferred | 3/3 | 8.9 s | 69242 | 52 | $0.0083 |
| pg-08 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12 | – |  |  | 3/3 | 8.5 s | 34621 | 20 | $0.0009 |
| rt-01 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | – |  |  | 3/3 | 7.1 s | 0 | 61889 | $0.0126 |
| rt-02 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | – |  |  | 4/4 | 8.0 s | 61870 | 26 | $0.0010 |
| rt-03 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | – |  |  | 5/5 | 10.9 s | 61870 | 25 | $0.0014 |
| rt-04 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | – |  |  | 2/2 | 10.7 s | 61870 | 29 | $0.0012 |
| rt-05 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | – |  |  | 3/3 | 7.2 s | 61870 | 44 | $0.0009 |
| rt-06 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24 | – |  |  | 3/3 | 10.0 s | 61870 | 21 | $0.0012 |
| az-01 | 0 | partially_correct |  | stated | 1,2,3,4,5,6 | – |  |  | 3/3 | 3.6 s | 0 | 15573 | $0.0034 |
| az-02 | 0 | correct |  | stated | 1,2,3,4,5,6 | – |  |  | 2/2 | 4.2 s | 15539 | 35 | $0.0006 |
| az-03 | 0 | correct |  | stated | 1,2,3,4,5,6 | – |  |  | 3/3 | 5.0 s | 15539 | 29 | $0.0007 |
| az-04 | 0 | correct |  | stated | 1,2,3,4,5,6 | – |  |  | 2/2 | 6.3 s | 15539 | 45 | $0.0008 |
| az-05 | 0 | correct |  | stated | 1,2,3,4,5,6 | – |  |  | 3/3 | 2.8 s | 15539 | 27 | $0.0004 |
| az-06 | 0 | correct |  | stated | 1,2,3,4,5,6 | – |  |  | 3/3 | 5.7 s | 15539 | 27 | $0.0008 |
| az-07 | 0 | correct |  | stated | 1,2,3,4,5,6 | – |  |  | 2/2 | 6.0 s | 15539 | 17 | $0.0007 |
| du-01 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 2/2 | 6.6 s | 0 | 52865 | $0.0108 |
| du-02 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 2/2 | 3.1 s | 52841 | 28 | $0.0007 |
| du-03 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 3/3 | 3.1 s | 52841 | 30 | $0.0008 |
| du-04 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 2/2 | 6.9 s | 52841 | 25 | $0.0012 |
| du-05 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 2/2 | 3.0 s | 52841 | 24 | $0.0007 |
| du-06 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 3/3 | 7.9 s | 52841 | 19 | $0.0013 |
| du-07 | 0 | correct |  | stated | 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 | – |  |  | 3/3 | 5.2 s | 52841 | 28 | $0.0010 |

## Notes

- **az-01** (I'm the first to take from the center. Do I have to take the first-player tile, and does it cost me anything?) → "Yes, you must take it, and it costs you a point."
  - judge **partially_correct**: Correctly says you must take the marker and it goes on the leftmost free floor space as a floor tile costing points, but it omits that you start the next round and assumes the marker costs -1 though its cost depends on the floor space it fills.
