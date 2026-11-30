# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: bm25-pdf
k: 4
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
| Verdict correct — **LLM judge** | 9/17 (53%) (+3 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 12/17 (71%) |
| Quotes matched on claimed page | 49/49 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 17/17 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 3.5 / 4.1 |
| Step 1 ready median / p90 (s) | 4.2 / 4.8 |
| Step 1 within 5 s | 16/17 (94%) |
| Total answer cost | $0.107 (judge extra: 73525 in / 2460 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 1 | 2.9 / 2.9 | 3.0 / 3.0 | 3.3 / 3.3 | 3.9 / 3.9 | 3.9 / 3.9 | 5.7 / 5.7 |
| warm | 16 | 3.1 / 3.7 | 3.4 / 3.9 | 3.5 / 4.2 | 4.3 / 4.8 | 4.2 / 4.8 | 5.8 / 7.7 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 1 | 4 | 0 | 13129 | 475 | $0.0061 |
| warm | 16 | 4 | 0 | 14857 | 482 | $0.0063 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.03 · 20 q → $0.13

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| ra-rt-01 | cold | ok | correct | ✓ | 4/4 | 3.3 | 3.9 | 5.7 | $0.0061 |
| ra-rt-02 | warm | ok | incorrect | ✗ | 1/1 | 2.8 | 3.2 | 5.5 | $0.0067 |
| ra-rt-03 | warm | ok | incorrect | ✗ | 2/2 | 3.4 | 4.2 | 5.1 | $0.0047 |
| ra-rt-04 | warm | ok | correct | ✓ | 4/4 | 3.5 | 3.9 | 5.8 | $0.0060 |
| ra-rt-05 | warm | ok | correct | ✓ | 3/3 | 3.4 | 3.8 | 5.5 | $0.0063 |
| ra-rt-06 | warm | ok | incorrect | ✗ | 1/1 | 3.0 | 3.6 | 4.9 | $0.0050 |
| ra-rs-01 | warm | ok | correct | ✓ | 4/4 | 3.6 | 4.1 | 5.8 | $0.0061 |
| ra-rs-02 | warm | ok | partially_correct | ✓ | 2/2 | 5.1 | 5.6 | 8.3 | $0.0082 |
| ra-rs-03 | warm | ok | correct | ✓ | 4/4 | 3.6 | 4.3 | 6.2 | $0.0062 |
| ra-rs-04 | warm | ok | correct | ✓ | 2/2 | 3.7 | 4.3 | 5.3 | $0.0053 |
| ra-rs-05 | warm | ok | correct | ✓ | 3/3 | 4.2 | 4.8 | 6.4 | $0.0062 |
| ra-rs-06 | warm | ok | correct | ✓ | 3/3 | 3.4 | 3.9 | 4.9 | $0.0050 |
| ra-n1 | warm | ok | correct | ✓ | 7/7 | 3.8 | 4.8 | 7.6 | $0.0087 |
| ra-n2 | warm | ok | partially_correct | ✓ | 3/3 | 3.3 | 3.7 | 5.2 | $0.0059 |
| ra-n3 | warm | ok | incorrect | ✗ | 1/1 | 3.3 | 4.2 | 5.8 | $0.0059 |
| ra-n4 | warm | ok | partially_correct | ✓ | 3/3 | 4.1 | 4.8 | 7.7 | $0.0085 |
| ra-n5 | warm | ok | incorrect | ✗ | 2/2 | 3.5 | 4.4 | 6.0 | $0.0064 |

## Rulebooks sent

| Id | Books in play | PDF sent | Confidence | Cited |
|---|---|---|---|---|
| ra-rt-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.9 |
| ra-rt-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Learning to Play p.11 |
| ra-rt-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Learning to Play p.2 |
| ra-rt-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.6, Learning to Play p.14 |
| ra-rt-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.15 |
| ra-rt-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Law of Rootbotics p.7 |
| ra-rs-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.11, Riverfolk p.3 |
| ra-rs-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.12, Riverfolk p.5 |
| ra-rs-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.15, Underworld p.4 |
| ra-rs-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Marauder p.7, Marauder p.8 |
| ra-rs-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.19, Homeland p.3 |
| ra-rs-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Rootbotics p.2, Law of Rootbotics p.7 |
| ra-n1 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Walkthrough p.15, Learning to Play p.13, Homeland p.3 |
| ra-n2 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.2, Law of Rootbotics p.20 |
| ra-n3 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Learning to Play p.8 |
| ra-n4 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.9, Law of Root p.10 |
| ra-n5 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Walkthrough p.19, Law of Root p.2 |

## Misses

**ra-rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **incorrect**: The rulebook does cover this: Law of Root 2.5 says a tie means no one rules the clearing, and the Eyrie's Lords of the Forest (7.2.2) is the exception when they have a piece there. The assistant wrongly claimed the general rule is not in the supplied pages and answered not_covered, so it gave no definite ruling. Its remark that the Eyrie rule ties is right, but it never states that nobody rules a tie, and it omits the condition that the Eyrie need at least one piece there.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Not covered here; the Eyrie rules ties, others do not. (not_covered)
- cited pages [43] don't include an expected page

**ra-rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The rulebook pages do cover this. Law of Root 4.2.1 and Learning to Play p.5 both say that to move you must rule the origin clearing, the destination clearing, or both. If the cats rule both clearings, the mover rules neither and cannot move. The assistant said the movement rule is not on the pages (not_covered), which is wrong, and it gave no ruling that the move is disallowed.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: The excerpt doesn't cover the general movement rule. (not_covered)
- cited pages [34] don't include an expected page

**ra-rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The pages do cover this. Law of Root 4.2.1 says to move you must rule the origin clearing, the destination clearing, or both, and Learning to Play p.5 says that on a tie no one is ruler. The expected ruling follows from these: the cats can leave only if they rule the destination, because the tied origin gives them no rule. The assistant wrongly said the Move rule is not on these pages and gave no ruling. It also wrongly said the birds rule the tied clearing, which is true but irrelevant to the cats' ability to move.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Not covered by these pages; the excerpt lacks Marquise movement rules. (not_covered)
- cited pages [139] don't include an expected page

**ra-rs-02** — The Riverfolk have 5 funds and someone just removed one of their trade posts. How many funds do they lose, and can they build that trade post again?
- judge **partially_correct**: The assistant gets the main outcome right: lose 3 funds (half of 5, rounded up) and the trade post is permanently gone. This matches Law of Root 11.2.5 on the page. However, it adds a branch claiming that if the Riverfolk is a bot, its trade posts return to its board and can be rebuilt. The provided pages (Law of Root, Riverfolk guide) do not support this, and the Rootbotics rulebook is not shown. That claim is unsupported by the pages, so it counts as invented. It also does not note that the Law of Root's 'rounded up' overrides the guide. The core answer is correct, but the unsupported branch weakens it.
  - expected: They lose 3 funds (half, rounded up) and the trade post leaves the game for good. The Law of Root (rules reference, 11.2.5 Trade Disruption) adds 'rounded up', which the Riverfolk learning guide leaves out; it overrides the guide.
  - got: They lose 3 funds, leaving 2, and the post is gone forever. (stated)

**ra-n2** — can my guys go into the moles' burrow?
- judge **partially_correct**: The core outcome is right: non-Duchy pieces cannot enter the Burrow. But the assistant says only Duchy "warriors" may enter. The rulebook says non-Duchy pieces cannot be placed in or moved into it, and the Underworld summary says only Duchy warriors can enter. The assistant also never states that the Duchy always rules the Burrow, though that is not central to the question. Its claim that a clearing with a tunnel token is adjacent to the Burrow is supported. Overall it gives the correct "No" with slight imprecision.
  - expected: No. Only the Underground Duchy's pieces can be placed in or moved into the Burrow; the Duchy always rules it.
  - got: No, only Duchy warriors may enter the Burrow. (stated)

**ra-n3** — can I kill the rats' boss with a card that removes pieces, outside a fight?
- judge **incorrect**: The rulebook pages do cover this. Law of Root 14.2.2 and Marauder p.2 both say the Lord of the Hundreds' warlord is a warrior that cannot be removed outside of battle. The assistant wrongly claimed the Marauder pages were missing and that no ruling is possible, instead of answering No as expected.
  - expected: No. The Lord of the Hundreds' warlord cannot be removed outside of battle.
  - got: The excerpt does not say whether the rats' boss can be removed. (not_covered)
- cited pages [40] don't include an expected page

**ra-n4** — does the raccoon pay extra to walk into a spot with guys from a faction he made hostile?
- judge **partially_correct**: The core ruling matches: moving into a clearing with Hostile warriors costs one extra boot, even if forced (9.2.9.III.b, 9.5.1). But the assistant adds a branch that Glide (Harrier) pays no extra boot, which the rulebook pages do not support. Slip is supported (9.4.2), but Glide is not on these pages, and Harrier's ability is only mentioned for moving alone. This is an unsupported claim about the Harrier's Glide. The assistant also says only warriors matter, which is supported. Because of the unsupported Glide claim, the answer is not fully correct.
  - expected: Yes. The Vagabond must exhaust an extra boot to move into a clearing with any warriors of a Hostile faction (even if forced).
  - got: Yes, he exhausts one extra boot to enter. (stated)

**ra-n5** — rats evening, I've got 3 spots with my guys and no one else in them, how many points?
- judge **incorrect**: The pages do cover this: Law of Root 14.6.2 (Oppress) is the Hundreds (Rats) Evening scoring, which gives 2 points for three or four ruled clearings with a Hundreds piece and no enemy pieces. The assistant said the rule is missing and gave no score, so it did not reach the expected 2-point ruling.
  - expected: 2 points (Oppress): 3 or 4 ruled clearings with a Hundreds piece and no enemy pieces score two; it must be clearings the Hundreds rule.
  - got: Not covered by these pages; the Rats' scoring rule is missing. (not_covered)
- cited pages [2, 75] don't include an expected page

