# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: route-text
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
| Verdict correct — **LLM judge** | 11/17 (65%) (+3 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 15/17 (88%) |
| Quotes matched on claimed page | 49/49 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 16/17 (94%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 2.8 / 3.3 |
| Step 1 ready median / p90 (s) | 3.4 / 3.9 |
| Step 1 within 5 s | 16/17 (94%) |
| Total answer cost | $0.542 (judge extra: 70567 in / 2487 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 1 | 2.4 / 2.4 | 2.6 / 2.6 | 2.6 / 2.6 | 3.2 / 3.2 | 3.2 / 3.2 | 5.2 / 5.2 |
| warm | 16 | 2.4 / 2.9 | 2.8 / 3.2 | 2.9 / 3.6 | 3.4 / 3.9 | 3.5 / 4.0 | 5.7 / 7.4 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 1 | 4 | 5672 | 0 | 493 | $0.0280 |
| warm | 16 | 4 | 6563 | 1861 | 535 | $0.0321 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.03 · 5 q → $0.16 · 20 q → $0.64

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| ra-rt-01 | cold | ok | correct | ✓ | 4/4 | 2.6 | 3.2 | 5.2 | $0.0280 |
| ra-rt-02 | warm | ok | partially_correct | ✓ | 3/3 | 2.5 | 3.2 | 6.6 | $0.0353 |
| ra-rt-03 | warm | ok | incorrect | ✓ | 3/3 | 2.8 | 3.5 | 6.0 | $0.0072 |
| ra-rt-04 | warm | ok | correct | ✓ | 4/4 | 3.1 | 3.8 | 5.2 | $0.0057 |
| ra-rt-05 | warm | ok | correct | ✓ | 2/2 | 2.5 | 3.2 | 4.8 | $0.0429 |
| ra-rt-06 | warm | ok | correct | ✓ | 4/4 | 2.8 | 3.2 | 6.1 | $0.0465 |
| ra-rs-01 | warm | ok | correct | ✓ | 3/3 | 2.4 | 3.0 | 4.4 | $0.0053 |
| ra-rs-02 | warm | ok | partially_correct | ✓ | 3/3 | 3.6 | 4.0 | 7.8 | $0.0302 |
| ra-rs-03 | warm | ok | correct | ✓ | 3/3 | 3.1 | 3.9 | 5.5 | $0.0361 |
| ra-rs-04 | warm | ok | correct | ✓ | 2/2 | 2.7 | 3.3 | 4.9 | $0.0522 |
| ra-rs-05 | warm | ok | correct | ✓ | 3/3 | 3.3 | 3.9 | 5.7 | $0.0275 |
| ra-rs-06 | warm | ok | correct | ✓ | 2/2 | 2.6 | 3.2 | 4.3 | $0.0426 |
| ra-n1 | warm | ok | correct | ✓ | 5/5 | 3.2 | 3.7 | 7.4 | $0.0480 |
| ra-n2 | warm | ok | partially_correct | ✓ | 3/3 | 2.9 | 3.4 | 5.3 | $0.0336 |
| ra-n3 | warm | ok | incorrect | ✗ | 2/2 | 3.0 | 3.9 | 5.8 | $0.0461 |
| ra-n4 | warm | ok | correct | ✓ | 3/3 | 2.7 | 3.3 | 5.0 | $0.0058 |
| ra-n5 | warm | ok | incorrect | ✗ | 0/0 | 5.4 | 6.1 | 6.9 | $0.0493 |

## Rulebooks sent

| Id | Books in play | PDF sent | Confidence | Cited |
|---|---|---|---|---|
| ra-rt-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.9 |
| ra-rt-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Law of Root p.3 |
| ra-rt-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.5 |
| ra-rt-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.3, Learning to Play p.6 |
| ra-rt-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.8, Learning to Play p.15 |
| ra-rt-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.5, Learning to Play p.11 |
| ra-rs-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.11, Riverfolk p.3, Law of Root p.12 |
| ra-rs-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Riverfolk p.5 |
| ra-rs-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.4 |
| ra-rs-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Marauder p.7, Marauder p.9 |
| ra-rs-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Homeland p.3 |
| ra-rs-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Rootbotics p.2 |
| ra-n1 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.13, Learning to Play p.12 |
| ra-n2 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.2, Law of Rootbotics p.20 |
| ra-n3 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Law of Root p.22, Law of Root p.9 |
| ra-n4 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.9, Walkthrough p.11 |
| ra-n5 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered |  |

## Misses

**ra-rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **partially_correct**: The assistant gets the general rule right: a tie means nobody rules, and tokens and pawns do not count. It never mentions the Eyrie exception (Lords of the Forest, 7.2.2). The question is about the cats and 'I', so the asker could be the Eyrie, and the expected ruling turns on that case. The answer is also hedged across branches about piece types. It does not state that the Eyrie rule a tied clearing where they have at least one piece.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it unless pieces are warriors or buildings and one side leads. (inferred)

**ra-rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The question asks whether a player (not the cats) can move between two clearings the cats rule. Per rule 4.2.1, you must rule the origin or destination, so the answer is No. The assistant's headline verdict is 'Yes' and rests on the assumption that the user is the cats. Its 'No' appears only as a branch for non-cat players. The question says 'the cats own', which implies the asker is not the cats, so the main outcome is wrong.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, ruling either clearing is enough to move. (inferred)

**ra-rs-02** — The Riverfolk have 5 funds and someone just removed one of their trade posts. How many funds do they lose, and can they build that trade post again?
- judge **partially_correct**: The assistant correctly says the trade post is removed permanently and cannot be rebuilt. However, it does not settle the number of funds lost. It gives rounding down (2) and rounding up (3) as branches and claims the rounding rule is not in the excerpt. The provided pages include Law of Root 11.2.5, which says 'rounded up', so the answer is 3. The assistant therefore leaves out the key detail that settles the amount.
  - expected: They lose 3 funds (half, rounded up) and the trade post leaves the game for good. The Law of Root (rules reference, 11.2.5 Trade Disruption) adds 'rounded up', which the Riverfolk learning guide leaves out; it overrides the guide.
  - got: They remove half their funds; that trade post can never be rebuilt. (inferred)

**ra-n2** — can my guys go into the moles' burrow?
- judge **partially_correct**: The core outcome is right: non-Duchy pieces can't enter the Burrow, and the rulebook pages support this. But the verdict says only Duchy 'warriors' may enter, whereas the rule covers all Duchy pieces. The expected ruling says only the Duchy's pieces can be placed in or moved into the Burrow, and that the Duchy always rules it. The assistant also adds an unsupported claim in step 3 that only the Duchy can use the tunnel adjacency. The pages do not say this, and the Burrow's adjacency to tunnel clearings is simply part of its definition. These are minor flaws, but the answer is slightly off on the pieces covered and adds an unsupported detail.
  - expected: No. Only the Underground Duchy's pieces can be placed in or moved into the Burrow; the Duchy always rules it.
  - got: No, only Duchy warriors can enter the Burrow. (stated)

**ra-n3** — can I kill the rats' boss with a card that removes pieces, outside a fight?
- judge **incorrect**: The rulebook pages do cover this. Law of Root 14.2.2 and the Marauder page both say the Lord of the Hundreds' warlord is a warrior that cannot be removed outside of battle. The expected ruling is therefore No. The assistant said the pages do not cover the Hundreds' rules and gave no verdict, which is wrong because the pages include the warlord rule.
  - expected: No. The Lord of the Hundreds' warlord cannot be removed outside of battle.
  - got: Not settled by these pages; the rats' rules are missing. (not_covered)
- cited pages [9, 22] don't include an expected page

**ra-n5** — rats evening, I've got 3 spots with my guys and no one else in them, how many points?
- judge **incorrect**: The rulebook page provided does cover Hundreds Evening scoring (14.6.2 Oppress): three or four ruled clearings with a Hundreds piece and no enemy pieces score two points. The assistant claimed the pages had no such rules and gave no answer, so it missed the expected 2 points. It also misdescribed the excerpt's contents.
  - expected: 2 points (Oppress): 3 or 4 ruled clearings with a Hundreds piece and no enemy pieces score two; it must be clearings the Hundreds rule.
  - got: The provided pages don't cover Hundreds Evening scoring. (not_covered)
- cited pages [] don't include an expected page

