# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: route-pdf
k: 6
model: claude-sonnet-5-5
mode: json
effort: low
questions: questions/root-all.json
router: claude-haiku-5-5
judge: (bench judge)


## Summary

| Metric | Value |
|---|---|
| Questions run | 17 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 12/17 (71%) (+1 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 14/17 (82%) |
| Quotes matched on claimed page | 53/53 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 17/17 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 4.4 / 5.5 |
| Step 1 ready median / p90 (s) | 4.9 / 6.2 |
| Step 1 within 5 s | 9/17 (53%) |
| Total answer cost | $0.708 (judge extra: 75104 in / 2210 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 1 | 4.0 / 4.0 | 4.3 / 4.3 | 4.3 / 4.3 | 4.7 / 4.7 | 4.7 / 4.7 | 6.9 / 6.9 |
| warm | 16 | 3.9 / 5.3 | 4.4 / 5.6 | 4.4 / 5.8 | 5.1 / 6.4 | 5.1 / 6.4 | 7.1 / 8.4 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 1 | 4 | 0 | 10362 | 462 | $0.0060 |
| warm | 16 | 4 | 9542 | 3931 | 499 | $0.0439 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.18 · 20 q → $0.84

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| ra-rt-01 | cold | ok | correct | ✓ | 4/4 | 4.3 | 4.7 | 6.9 | $0.0060 |
| ra-rt-02 | warm | ok | incorrect | ✓ | 3/3 | 3.8 | 4.5 | 6.9 | $0.0396 |
| ra-rt-03 | warm | ok | incorrect | ✓ | 3/3 | 4.4 | 5.1 | 6.7 | $0.0521 |
| ra-rt-04 | warm | ok | correct | ✓ | 4/4 | 4.7 | 5.3 | 7.1 | $0.0066 |
| ra-rt-05 | warm | ok | correct | ✓ | 4/4 | 5.1 | 5.7 | 7.4 | $0.0641 |
| ra-rt-06 | warm | ok | incorrect | ✓ | 4/4 | 6.2 | 7.0 | 9.3 | $0.0890 |
| ra-rs-01 | warm | ok | correct | ✓ | 3/3 | 4.4 | 4.9 | 6.5 | $0.0062 |
| ra-rs-02 | warm | ok | partially_correct | ✓ | 2/2 | 4.0 | 4.7 | 8.4 | $0.0088 |
| ra-rs-03 | warm | ok | correct | ✓ | 3/3 | 3.8 | 4.5 | 6.3 | $0.0064 |
| ra-rs-04 | warm | ok | correct | ✓ | 3/3 | 5.8 | 6.4 | 8.2 | $0.0061 |
| ra-rs-05 | warm | ok | correct | ✓ | 3/3 | 5.2 | 5.6 | 7.4 | $0.0510 |
| ra-rs-06 | warm | ok | correct | ✓ | 2/2 | 3.5 | 4.1 | 5.3 | $0.0502 |
| ra-n1 | warm | ok | correct | ✓ | 5/5 | 3.8 | 4.6 | 6.8 | $0.0644 |
| ra-n2 | warm | ok | correct | ✓ | 3/3 | 4.1 | 4.8 | 6.3 | $0.0655 |
| ra-n3 | warm | ok | incorrect | ✗ | 2/2 | 5.5 | 6.2 | 7.9 | $0.0816 |
| ra-n4 | warm | ok | correct | ✗ | 2/2 | 3.8 | 4.2 | 5.9 | $0.0420 |
| ra-n5 | warm | ok | correct | ✗ | 3/3 | 4.8 | 5.3 | 7.3 | $0.0688 |

## Rulebooks sent

| Id | Books in play | PDF sent | Confidence | Cited |
|---|---|---|---|---|
| ra-rt-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.9 |
| ra-rt-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.5 |
| ra-rt-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4 |
| ra-rt-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.3, Learning to Play p.6 |
| ra-rt-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.8, Learning to Play p.15 |
| ra-rt-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Law of Root p.3, Law of Root p.6, Law of Root p.2 |
| ra-rs-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.11, Law of Root p.12, Riverfolk p.3 |
| ra-rs-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Riverfolk p.5 |
| ra-rs-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.4 |
| ra-rs-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.17, Marauder p.7, Marauder p.9 |
| ra-rs-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.19, Homeland p.3 |
| ra-rs-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Rootbotics p.2 |
| ra-n1 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.13, Learning to Play p.12 |
| ra-n2 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.2, Law of Rootbotics p.20 |
| ra-n3 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Law of Root p.4, Law of Root p.16 |
| ra-n4 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.19, Walkthrough p.11 |
| ra-n5 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Marauder p.3 |

## Misses

**ra-rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **incorrect**: The question is about the cats versus the user, but the expected ruling includes the Eyrie exception (Lords of the Forest, 7.2.2). The assistant says nobody rules a tie and never mentions it. Its general tie rule is correct, but it omits the one exception that applies when the Eyrie are one of the tied players, so it misses the expected outcome in that case. It also adds a token-based branch that does not matter here.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it; a tie means no ruler. (inferred)

**ra-rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The question asks whether my warriors can move between two clearings both ruled by the cats (i.e., another faction). The rulebook requires you to rule the origin or destination clearing. If the cats rule both, you rule neither, so the move is illegal. The assistant treated the cats as the player's own faction, which misreads the question, and so reached the opposite outcome (Yes instead of No).
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, ruling either clearing is enough, so ruling both works. (stated)

**ra-rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The assistant says moving away is allowed with nothing requiring rule, and that the rulebook doesn't cover it. The rulebook does cover it: 4.2.1 says you must rule the origin clearing, the destination clearing, or both. On a tie nobody rules the origin, so the cats can leave only if they rule the destination. The assistant also wrongly says the March move rules are not in the pages. It does mention the Eyrie ruling ties, but that is a side point and not the answer to the cats' question.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Yes, moving away is allowed; nothing requires you to keep rule. (not_covered)

**ra-rs-02** — The Riverfolk have 5 funds and someone just removed one of their trade posts. How many funds do they lose, and can they build that trade post again?
- judge **partially_correct**: The assistant gets the permanent loss of the trade post right, and its "rounds up" branch gives the correct 3 funds. But it presents rounding as unspecified and treats both round-up and round-down as plausible, with a round-down branch of 2 funds. The Law of Root page 12 (11.2.5 I) states "rounded up" explicitly, so 3 is the only correct answer. The assistant hedged with an inferred confidence and no committed answer, which misses the key rule.
  - expected: They lose 3 funds (half, rounded up) and the trade post leaves the game for good. The Law of Root (rules reference, 11.2.5 Trade Disruption) adds 'rounded up', which the Riverfolk learning guide leaves out; it overrides the guide.
  - got: Half their funds are removed; that trade post can never be rebuilt. (inferred)

**ra-n3** — can I kill the rats' boss with a card that removes pieces, outside a fight?
- judge **incorrect**: The rulebook pages state this directly (Law of Root 14.2.2 and the Marauder page): the warlord is a warrior that cannot be removed outside of battle. So a card removing pieces outside a fight cannot remove it, and the expected ruling is 'No' with stated confidence. The assistant said the excerpt does not settle the question and gave not_covered. It also suggested the warlord could be hit by a card and would return via Anoint, which contradicts the rule. This is a different outcome from the expected one.
  - expected: No. The Lord of the Hundreds' warlord cannot be removed outside of battle.
  - got: The excerpt does not settle whether card removal can hit the warlord. (not_covered)
- cited pages [4, 16] don't include an expected page

**ra-n4** — does the raccoon pay extra to walk into a spot with guys from a faction he made hostile?
- cited pages [51, 67] don't include an expected page

**ra-n5** — rats evening, I've got 3 spots with my guys and no one else in them, how many points?
- cited pages [95] don't include an expected page

