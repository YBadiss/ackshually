# Conversation eval

```
engine: TypeScript (Engine/, conv-eval)
answerer: anthropic claude-haiku-5-5 (low)
model: claude-haiku-5-5
effort: low
answer language: fr
questions: questions/root-followups.json
pages: index {"wholeTextTokens":20000,"routedPages":5,"keywordPages":2,"fallbackOnNotCovered":true,"fallbackPages":12,"widerRetryPages":28,"singleBookAsPDF":true}
history: keptHistory (10, step 5)
```

| Metric | Value |
|---|---|
| Turns | 59 (12 conversations) |
| Correct — LLM judge | 53/59 (+1 partial, 5 incorrect; 0 not judged) |
| Every quote located | 59/59 turns (187/187 quotes) |
| Step 1 median / p90 | 2.9 s / 8.0 s |
| Cost: first turn (mean) / follow-up (mean, median) | $0.0032 / $0.0021, $0.0015 |
| Total answer cost (router included, judge not) | $0.138 |
| Fallbacks (not_covered retry) / reaching the whole PDF | 3/59 (5%) / 0 |
| Quoted page in the request | 49/59 |
| Tokens: cache read / cache write / uncached input | 856353 / 453384 / 248 |

| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c01-t1 | 0 | correct |  | stated | 2,4,8,17 | ✗ (3) |  |  | 4/4 | 7.7 s | 0 | 11354 | $0.0056 |
| c01-t2 | 1 | incorrect |  | stated | 3,4,17,24 | ✓ |  |  | 3/3 | 2.9 s | 11354 | 6740 | $0.0019 |
| c01-t3 | 2 | correct |  | stated | 2,3,4,5,15,17,23,24 | ✓ |  |  | 4/4 | 3.5 s | 18094 | 9741 | $0.0026 |
| c01-t4 | 3 | correct |  | stated | 2,3,5,15,17,22,23,24 | ✓ |  |  | 3/3 | 2.7 s | 27835 | 1883 | $0.0011 |
| c01-t5 | 4 | correct |  | stated | 2,3,4,5,15,17,22,23,24 | ✓ |  |  | 4/4 | 8.9 s | 29718 | 611 | $0.0017 |
| c02-t1 | 0 | correct |  | stated | 2,4,21 | ✓ |  |  | 3/3 | 6.3 s | 0 | 8235 | $0.0025 |
| c02-t2 | 1 | correct |  | stated | 4,20,21 | ✓ |  |  | 3/3 | 2.9 s | 8235 | 1729 | $0.0009 |
| c02-t3 | 2 | correct |  | stated | 4,15,20,21 | ✓ |  |  | 4/4 | 8.0 s | 9964 | 3497 | $0.0019 |
| c02-t4 | 3 | correct |  | stated | 4,20,21,26,27 | ✗ (6) |  |  | 3/3 | 3.1 s | 13461 | 6821 | $0.0019 |
| c02-t5 | 4 | correct |  | stated | 4,7,20,21,24,26,27 | ✗ (6) |  |  | 3/3 | 3.0 s | 20282 | 6730 | $0.0020 |
| c03-t1 | 0 | correct |  | stated | 5,6,24,25 | ✓ |  |  | 3/3 | 7.6 s | 0 | 14685 | $0.0040 |
| c03-t2 | 1 | correct |  | stated | 4,5,6,17,24,25 | ✓ |  |  | 3/3 | 2.7 s | 14685 | 4433 | $0.0014 |
| c03-t3 | 2 | correct |  | inferred | 5,6,7,24,25 | ✓ |  |  | 3/3 | 8.1 s | 19118 | 3122 | $0.0018 |
| c03-t4 | 3 | correct |  | stated | 4,5,6,24,25 | ✓ |  |  | 3/3 | 5.9 s | 22240 | 626 | $0.0012 |
| c03-t5 | 4 | correct |  | stated | 3,5,6,10,13,24,25 | ✓ |  |  | 3/3 | 2.6 s | 22866 | 6095 | $0.0019 |
| c03-t6 | 5 | correct |  | stated | 1,3,4,5,6,17,24,25 | ✓ |  |  | 2/2 | 2.9 s | 28961 | 1092 | $0.0009 |
| c04-t1 | 0 | correct |  | stated | 17,29,36 | ✗ (9) |  |  | 2/2 | 2.4 s | 0 | 5788 | $0.0015 |
| c04-t2 | 1 | correct |  | stated | 8,14,17,29,31,32,38 | ✓ |  |  | 3/3 | 2.5 s | 5788 | 10083 | $0.0025 |
| c04-t3 | 2 | correct |  | stated | 8,9,17,20,29,31,32 | ✓ |  |  | 3/3 | 2.4 s | 15871 | 3995 | $0.0014 |
| c04-t4 | 3 | incorrect |  | stated | 4,8,9,17,29,31,32,38 | ✓ |  |  | 3/3 | 2.3 s | 19866 | 3112 | $0.0012 |
| c04-t5 | 4 | partially_correct |  | stated | 8,9,17,29,31,32 | ✓ |  |  | 2/2 | 2.2 s | 22978 | 571 | $0.0007 |
| c05-t1 | 0 | correct |  | stated | 7,26,27 | ✗ (6) |  |  | 4/4 | 10.2 s | 0 | 11066 | $0.0036 |
| c05-t2 | 1 | correct |  | stated | 2,18,22,26,27 | ✗ (6) |  |  | 3/3 | 2.9 s | 11066 | 6149 | $0.0017 |
| c05-t3 | 2 | correct |  | stated | 2,6,18,26,27 | ✓ |  |  | 3/3 | 2.6 s | 17215 | 3339 | $0.0012 |
| c05-t4 | 3 | correct |  | stated | 2,7,8,18,26,27 | ✓ | wider_text @3.1s |  | 4/4 | 5.8 s | 41108 | 46587 | $0.0102 |
| c05-t5 | 4 | correct |  | stated | 2,6,7,18,26,27 | ✓ |  |  | 2/2 | 2.8 s | 23723 | 688 | $0.0007 |
| c06-t1 | 0 | correct |  | stated | 3,14,17,21,33 | ✓ |  |  | 5/5 | 7.7 s | 0 | 9802 | $0.0032 |
| c06-t2 | 1 | correct |  | stated | 3,14,17,18,21,33 | ✓ |  |  | 3/3 | 2.6 s | 9802 | 3006 | $0.0011 |
| c06-t3 | 2 | correct |  | stated | 3,14,17,21,33 | ✓ |  |  | 2/2 | 2.6 s | 12808 | 595 | $0.0006 |
| c06-t4 | 3 | correct |  | stated | 3,14,17,33,34 | ✓ |  |  | 2/2 | 2.7 s | 13403 | 1589 | $0.0008 |
| c06-t5 | 4 | correct |  | stated | 3,9,17,33,34,36 | ✗ (8) | wider_text @2.4s |  | 3/3 | 5.0 s | 29984 | 49952 | $0.0107 |
| c07-t1 | 0 | correct |  | stated | 2,3,4,15 | ✓ |  |  | 3/3 | 5.9 s | 0 | 12342 | $0.0033 |
| c07-t2 | 1 | correct |  | stated | 3,4,15,19,36 | ✓ |  |  | 3/3 | 2.9 s | 12342 | 3130 | $0.0012 |
| c07-t3 | 2 | incorrect |  | stated | 2,3,4,13,15,19,24 | ✗ (5,6) |  |  | 3/3 | 7.8 s | 15472 | 4717 | $0.0022 |
| c07-t4 | 3 | correct |  | stated | 2,3,4,5,15,19,22,24 | ✓ |  |  | 3/3 | 2.8 s | 20189 | 4264 | $0.0015 |
| c08-t1 | 0 | correct |  | stated | 2,11,17,40 | ✓ |  |  | 4/4 | 7.9 s | 0 | 10119 | $0.0032 |
| c08-t2 | 1 | correct |  | stated | 2,3,11,17,40 | ✓ |  |  | 3/3 | 2.5 s | 10119 | 3218 | $0.0012 |
| c08-t3 | 2 | correct |  | stated | 2,11,17,40,41 | ✓ |  |  | 3/3 | 2.3 s | 13337 | 1920 | $0.0009 |
| c08-t4 | 3 | correct |  | stated | 2,9,11,17,31,40 | ✓ |  |  | 3/3 | 2.5 s | 15257 | 5497 | $0.0017 |
| c08-t5 | 4 | correct |  | stated | 2,9,11,17,24,40,41 | ✓ |  |  | 3/3 | 2.4 s | 20754 | 4324 | $0.0015 |
| c09-t1 | 0 | correct |  | stated | 2,37,38,39 | ✗ (10) |  |  | 3/3 | 8.8 s | 0 | 7545 | $0.0027 |
| c09-t2 | 1 | incorrect |  | stated | 2,10,17,20,38,39 | ✓ |  |  | 4/4 | 2.3 s | 7545 | 5722 | $0.0017 |
| c09-t3 | 2 | correct |  | stated | 2,3,10,17,20,38,39 | ✓ | wider_text @2.4s |  | 3/3 | 4.3 s | 26534 | 53435 | $0.0113 |
| c09-t4 | 3 | correct |  | stated | 2,3,10,17,20,38,39 | ✓ |  |  | 3/3 | 7.4 s | 16498 | 505 | $0.0012 |
| c09-t5 | 4 | incorrect |  | stated | 2,3,10,20,38,39 | ✓ |  |  | 3/3 | 2.6 s | 17003 | 610 | $0.0007 |
| c10-t1 | 0 | correct |  | stated | 9,14,16,34 | ✓ |  |  | 3/3 | 6.1 s | 0 | 9712 | $0.0027 |
| c10-t2 | 1 | correct |  | stated | 1,16,26,34,40 | ✗ (4) |  |  | 2/2 | 2.7 s | 9712 | 3278 | $0.0011 |
| c10-t3 | 2 | correct |  | stated | 2,5,6,16,23,28,40 | ✓ |  |  | 3/3 | 3.2 s | 12990 | 12695 | $0.0031 |
| c11-t1 | 0 | correct |  | stated | 5,10,22,23 | ✓ |  |  | 3/3 | 6.2 s | 0 | 12845 | $0.0036 |
| c11-t2 | 1 | correct |  | stated | 2,4,5,14,22 | ✓ |  |  | 3/3 | 2.2 s | 12845 | 6942 | $0.0020 |
| c11-t3 | 2 | correct |  | stated | 2,4,5,14,18,22 | ✓ |  |  | 6/6 | 2.8 s | 19787 | 2744 | $0.0013 |
| c11-t4 | 3 | correct |  | stated | 2,4,5,14,15,18,22 | ✓ |  |  | 3/3 | 2.2 s | 22531 | 3725 | $0.0014 |
| c11-t5 | 4 | correct |  | stated | 2,4,5,6,14,15,18,22,24 | ✓ |  |  | 4/4 | 2.3 s | 26256 | 6940 | $0.0021 |
| c11-t6 | 5 | correct |  | stated | 2,4,5,6,14,15,18,22 | ✓ |  |  | 4/4 | 8.4 s | 33196 | 717 | $0.0018 |
| c11-t7 | 6 | correct |  | stated | 2,4,5,6,14,15,18,22 | ✓ |  |  | 4/4 | 2.4 s | 33913 | 747 | $0.0010 |
| c12-t1 | 0 | correct |  | stated | 3,14,17 | ✓ |  |  | 3/3 | 6.6 s | 0 | 7969 | $0.0024 |
| c12-t2 | 1 | correct |  | stated | 3,4,17,20,33,36 | ✓ |  |  | 3/3 | 3.0 s | 7969 | 5753 | $0.0017 |
| c12-t3 | 2 | correct |  | stated | 3,4,5,20,22 | ✓ |  |  | 3/3 | 3.1 s | 13722 | 4235 | $0.0015 |
| c12-t4 | 3 | correct |  | stated | 2,3,4,8,9,11,14,20,24 | ✓ |  |  | 4/4 | 3.0 s | 17957 | 14018 | $0.0035 |

## Notes

- **c01-t2** (Et si dans la clairière d'arrivée c'est égalité avec les oiseaux ?) → "Oui, les oiseaux contrôlent la clairière même à égalité."
  - judge **incorrect**: Birds rule tied clearings, but the answer says the cats can move there, which is wrong; the cats can't move unless they control the origin.
- **c04-t4** (Il a plus d'épée utilisable, il peut quand même attaquer ?) → "Oui, le Vagabond peut attaquer même sans épée intacte."
  - judge **incorrect**: Wrong: initiating battle requires exhausting a sword, so without a usable sword he cannot attack.
- **c04-t5** (Il peut garder combien d'objets dans sa sacoche ?) → "Le Vagabond garde 6 objets, plus 2 par sac visible."
  - judge **partially_correct**: Limit 6 plus 2 per bag is right, but the assumption that damaged items aren't counted contradicts the rule, which counts satchel and damaged box together.
- **c07-t3** (Les oiseaux marquent combien quand ils fabriquent des bottes ?) → "Moins de points que la normale, indiqués par une icône."
  - judge **incorrect**: Misses the rule: Disdain for Trade gives exactly 1 VP (7.2.3), not an unspecified reduced amount, and omits the Builder exception.
- **c09-t2** (When I attack them and kill their warriors, where do they go?) → "Ils vont dans la réserve du Culte, sauf si le Culte défend."
  - judge **incorrect**: Wrong: Revenge sends the Cult's warriors removed while defending into the Acolytes box; the user attacks, so the Cult is the defender and they go to Acolytes, but the answer says they go to the supply.
- **c09-t5** (What happens when I burn one of their gardens?) → "Le Culte défausse 1 carte au hasard ; le jardin va dans sa réserve."
  - judge **incorrect**: Right on the random discard, but it wrongly says no VP; a garden is a building, so removing it scores 1 VP.
