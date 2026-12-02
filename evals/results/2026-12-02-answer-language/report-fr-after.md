# Bench report

engine: TypeScript (Engine/, PDFium)
answer language: fr
model: claude-sonnet-5-5
mode: json
effort: low
questions: questions/m1-fr.json
pages: {"kind":"full"}
judge: (bench judge)


## Summary

| Metric | Value |
|---|---|
| Questions run | 21 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 19/21 (90%) (+1 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 20/20 (100%) |
| Quotes matched on claimed page | 65/65 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 21/21 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | 1/1 (100%) |
| Verdict time median / p90 (s) | 4.9 / 8.3 |
| Step 1 ready median / p90 (s) | 5.5 / 9.0 |
| Step 1 within 5 s | 9/21 (43%) |
| Total answer cost | $0.658 (judge extra: 67736 in / 2642 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 3 | 6.3 / 8.9 | 6.5 / 9.3 | 6.8 / 9.5 | 7.6 / 10.1 | 7.6 / 10.1 | 9.9 / 12.3 |
| warm | 17 | 4.5 / 7.6 | 4.7 / 8.0 | 4.9 / 8.0 | 5.5 / 8.8 | 5.5 / 8.8 | 7.5 / 11.7 |
| followup | 1 | 3.0 / 3.0 | 3.3 / 3.3 | 3.5 / 3.5 | 4.0 / 4.0 | 4.0 / 4.0 | 5.2 / 5.2 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 3 | 4 | 37481 | 0 | 670 | $0.1566 |
| warm | 17 | 4 | 46 | 35987 | 669 | $0.0105 |
| followup | 1 | 4 | 493 | 34742 | 381 | $0.0093 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.16 · 5 q → $0.20 · 20 q → $0.35

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 4/4 | 9.5 | 10.1 | 12.3 | $0.1454 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 3.6 | 4.5 | 7.0 | $0.0104 |
| pg-03 | warm | ok | correct | ✓ | 4/4 | 5.6 | 6.1 | 7.7 | $0.0087 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 8.0 | 8.8 | 12.0 | $0.0111 |
| pg-05 | warm | ok | correct | ✓ | 2/2 | 4.8 | 5.5 | 7.5 | $0.0084 |
| pg-06 | followup | ok | correct | ✓ | 1/1 | 3.5 | 4.0 | 5.2 | $0.0093 |
| pg-07 | warm | ok | correct | TODO | 3/3 | 3.2 | 4.3 | 6.2 | $0.0091 |
| pg-08 | warm | ok | correct | ✓ | 4/4 | 3.8 | 4.6 | 6.6 | $0.0094 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 6.8 | 7.6 | 9.9 | $0.2535 |
| rt-02 | warm | ok | correct | ✓ | 3/3 | 5.4 | 6.1 | 9.8 | $0.0150 |
| rt-03 | warm | ok | incorrect | ✓ | 3/3 | 5.9 | 6.5 | 11.3 | $0.0168 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 8.3 | 9.0 | 10.5 | $0.0113 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 9.0 | 9.9 | 11.7 | $0.0121 |
| rt-06 | warm | ok | correct | ✓ | 3/3 | 8.0 | 8.6 | 11.7 | $0.0136 |
| az-01 | cold | ok | partially_correct | ✓ | 4/4 | 4.2 | 4.9 | 8.4 | $0.0710 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.1 | 2.7 | 5.2 | $0.0082 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 1.8 | 2.6 | 4.5 | $0.0072 |
| az-04 | warm | ok | correct | ✓ | 2/2 | 1.8 | 2.6 | 4.4 | $0.0073 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 3.0 | 3.7 | 6.1 | $0.0082 |
| az-06 | warm | ok | correct | ✓ | 3/3 +box | 5.0 | 6.0 | 9.3 | $0.0148 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 4.9 | 5.3 | 7.3 | $0.0067 |

## Misses

**rt-03** — est-ce que mes gars peuvent aller d'un endroit contrôlé par les chats à un autre endroit que les chats contrôlent aussi ?
- judge **incorrect**: The question asks about moving between two clearings that the cats rule. The expected answer is no, because you must rule the origin or destination. The assistant opens with "Oui" (yes, except if you control one), which gives the opposite headline answer. Its reasoning steps do conclude that movement is forbidden, but the verdict and branches contradict that. The Vagabond branch (moves without ruling) is also not supported by the rulebook pages, which say only that the Vagabond can enter forests. The Eyrie tie branch is wrong too, since on a tie no one rules the clearing.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Oui, sauf si vous contrôlez au moins l'une des deux clairières. (stated)

**az-01** — Je suis le premier à prendre au centre. Est-ce que je dois prendre la tuile premier joueur, et est-ce que ça me coûte quelque chose ?
- judge **partially_correct**: The assistant correctly says the marker is mandatory, goes on the leftmost free floor space, counts as a normal floor tile and costs points. It also correctly says you start next round. But the headline verdict says it costs 1 point, which is only true if the floor line is empty. The branch hedges with the correct general rule (cost depends on the space), yet the main answer is stated as a flat 1 point. The expected ruling just says it costs points per its floor space, so the direction is right but the headline cost is imprecise.
  - expected: Yes: you must take it, place it on the leftmost free space of your floor line (it counts as a floor tile, so it costs points), and you start the next round.
  - got: Oui, vous le prenez obligatoirement, et il coûte 1 point. (stated)

