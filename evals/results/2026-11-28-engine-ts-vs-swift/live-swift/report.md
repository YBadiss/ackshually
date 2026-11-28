# Bench report — claude-sonnet-5-5 / json / effort low

- Date: 2026-11-28 19:49:17 +0000
- Questions: `m1.json`
- Model: `claude-sonnet-5-5` · effort `low` · evidence mode `json` (structured outputs)
- Verdict correctness is graded by an **LLM judge** (`claude-sonnet-5-5`), not by a human.
- Pages sent: full PDF

## Summary

| Metric | Value |
|---|---|
| Questions run | 28 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 24/28 (86%) (+4 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 27/27 (100%) |
| Quotes matched on claimed page | 85/88 (97%) (+1 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 1 / 1 |
| Answers with every quote matched | 25/28 (89%) |
| Figure boxes sane (inside page, not degenerate/whole page) | 1/1 (100%) |
| Verdict time median / p90 (s) | 4.1 / 6.7 |
| Step 1 ready median / p90 (s) | 4.8 / 7.2 |
| Step 1 within 5 s | 17/28 (61%) |
| Total answer cost | $0.530 (judge extra: 82935 in / 3824 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 4 | 4.7 / 5.6 | 5.0 / 5.9 | 5.2 / 5.9 | 6.1 / 6.6 | 6.1 / 6.6 | 8.0 / 8.1 |
| warm | 23 | 3.1 / 6.2 | 3.4 / 6.6 | 3.5 / 7.0 | 4.2 / 7.3 | 4.3 / 7.3 | 6.0 / 10.3 |
| followup | 1 | 6.3 / 6.3 | 6.6 / 6.6 | 6.7 / 6.7 | 7.2 / 7.2 | 7.2 / 7.2 | 9.0 / 9.0 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 4 | 4 | 17109 | 24137 | 498 | $0.0758 |
| warm | 23 | 4 | 14 | 40332 | 533 | $0.0094 |
| followup | 1 | 4 | 470 | 34643 | 395 | $0.0093 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.08 · 5 q → $0.11 · 20 q → $0.25

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 3/3 | 4.7 | 5.3 | 7.1 | $0.0084 |
| pg-02 | warm | ok | partially_correct | ✓ | 4/4 | 4.6 | 5.1 | 7.6 | $0.0094 |
| pg-03 | warm | ok | correct | ✓ | 4/4 | 3.6 | 4.4 | 6.3 | $0.0082 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 3.7 | 4.3 | 8.0 | $0.0114 |
| pg-05 | warm | ok | correct | ✓ | 2/2 | 4.2 | 4.9 | 6.5 | $0.0080 |
| pg-06 | followup | ok | correct | ✓ | 2/2 | 6.7 | 7.2 | 9.0 | $0.0093 |
| pg-07 | warm | ok | correct | TODO | 2/3 | 3.4 | 4.4 | 6.0 | $0.0077 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 4.9 | 5.6 | 7.7 | $0.0087 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 5.9 | 6.6 | 8.1 | $0.0103 |
| rt-02 | warm | ok | partially_correct | ✓ | 3/3 | 7.5 | 8.2 | 11.6 | $0.0142 |
| rt-03 | warm | ok | partially_correct | ✓ | 2/3 | 6.5 | 6.9 | 10.4 | $0.0139 |
| rt-04 | warm | ok | correct | ✓ | 3/3 | 6.5 | 7.0 | 9.0 | $0.0107 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 7.8 | 8.2 | 10.0 | $0.0108 |
| rt-06 | warm | ok | partially_correct | ✓ | 3/4 | 7.0 | 7.3 | 10.3 | $0.0126 |
| az-01 | cold | ok | correct | ✓ | 5/5 | 4.3 | 4.9 | 7.2 | $0.0679 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.5 | 3.2 | 4.8 | $0.0064 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 2.4 | 3.0 | 4.7 | $0.0061 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 2.4 | 2.7 | 5.4 | $0.0078 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 2.5 | 2.9 | 4.5 | $0.0064 |
| az-06 | warm | ok | correct | ✓ | 3/3 +box | 2.5 | 2.8 | 5.8 | $0.0086 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 2.4 | 2.9 | 4.5 | $0.0059 |
| du-01 | cold | ok | correct | ✓ | 3/3 | 5.2 | 6.1 | 8.0 | $0.2168 |
| du-02 | warm | ok | correct | ✓ | 2/2 | 3.2 | 3.8 | 5.6 | $0.0104 |
| du-03 | warm | ok | correct | ✓ | 4/4 | 2.8 | 3.4 | 5.1 | $0.0101 |
| du-04 | warm | ok | correct | ✓ | 3/3 | 2.7 | 3.2 | 4.9 | $0.0098 |
| du-05 | warm | ok | correct | ✓ | 3/3 | 4.1 | 4.8 | 6.6 | $0.0101 |
| du-06 | warm | ok | correct | ✓ | 4/4 | 2.7 | 3.3 | 5.6 | $0.0110 |
| du-07 | warm | ok | correct | ✓ | 2/2 | 3.5 | 4.2 | 5.0 | $0.0087 |

## Misses

**pg-02** — I already have 3 plants and just won a 4th in the auction. What happens to my plants and the coal sitting on them?
- judge **partially_correct**: The core ruling is right: scrap one of your other plants (never the new one), move coal to remaining plants if they can store it, and return the rest to the supply, not the market. But the assumptions say that if you scrap another plant, its coal stays where it is. That is confusing and misleading: coal on a scrapped plant cannot stay, and it must be moved or returned to the supply. The verdict is also terse, and it says to scrap an "older" plant, which the rulebook does not require.
  - expected: Scrap one of your other plants (never the one you just bought): you may only own 3 plants at any time. Resources on the scrapped plant may move to your remaining plants if they can store them; otherwise they go back to the supply, not the resource market.
  - got: Scrap one older plant; move coal to your others if space. (stated)

**pg-07** — Can I lend 20 Elektro to another player and have them pay me back next round?
- step 1 p.6: matched on p.12 (claimed p.6) — “Each player earns cash from the bank based on the number of cities they power as shown on the payment summary card.”

**rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **partially_correct**: The headline ruling is right: a tie means nobody rules, except the Eyrie, who rule tied clearings (Lords of the Forest). However, the assistant also adds a Vagabond branch saying the cats rule if the player's only pieces are the pawn. This contradicts the stated scenario of 2 pieces each and muddles the answer. The reasoning also says the Eyrie 'win a tie' even though the cats are tied with them there. The rulebook does say the Eyrie rule tied clearings, but the assistant never states clearly that the Eyrie rule only where they have pieces. The main answer is correct, but the extra Vagabond branch is confusing and unsupported for this situation.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it, unless you are the Eyrie. (stated)

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **partially_correct**: The core ruling is right: you must rule the origin or destination, so you cannot move between two clearings the cats rule. But the assistant adds two branches the rulebook pages do not support. It says the Eyrie can move from a tied clearing, yet the pages say that on a tie no one is ruler. It also says the Vagabond can move regardless of who rules, and nothing on these pages says that. The pages only say forests are Vagabond-only. These unsupported exceptions weaken an otherwise correct answer.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: No, you must rule the origin or the destination. (stated)
- step 3 p.5: partial match (68% of the quote) — “They don’t rule this clearing either, so they cannot move here.”

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **partially_correct**: The assistant reaches the right outcome only by assuming the Eyrie are the birds in the tie, and it reads the rules mostly correctly. The rulebook says you move if you rule the clearing you leave or the one you enter, and the Eyrie rule tied clearings. So the cats can leave a tied spot only by ruling the destination. However, the assistant's reasoning is muddled. Step 2 says "on a tie nobody rules," then uses Lords of the Forest to explain why the Marquise does not rule the clearing. The expected ruling says that on a tie no one rules the starting clearing, so it cannot be the one that lets the cats move. The Eyrie branch is a further point: the assistant treats Eyrie rule as the premise instead of a branch. Its verdict is mostly right, but it blurs this key condition and rests on an assumption.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: No, unless the Marquise rules the destination clearing. (inferred)
- step 3 p.5: not matched (best error 44%) — “They do rule this clearing, so they can move here.”

