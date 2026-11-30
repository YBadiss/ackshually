# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: index
k: 5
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
| Verdict correct — **LLM judge** | 13/17 (76%) (+2 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 17/17 (100%) |
| Quotes matched on claimed page | 53/53 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 17/17 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 3.3 / 3.7 |
| Step 1 ready median / p90 (s) | 3.8 / 4.3 |
| Step 1 within 5 s | 16/17 (94%) |
| Total answer cost | $0.753 (judge extra: 67996 in / 2608 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 1 | 2.7 / 2.7 | 2.9 / 2.9 | 2.9 / 2.9 | 3.8 / 3.8 | 3.8 / 3.8 | 6.3 / 6.3 |
| warm | 16 | 2.7 / 3.1 | 3.3 / 3.7 | 3.3 / 3.7 | 3.8 / 4.4 | 3.8 / 4.4 | 5.4 / 7.3 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 1 | 4 | 7797 | 0 | 623 | $0.0378 |
| warm | 16 | 4 | 9807 | 0 | 512 | $0.0447 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.04 · 5 q → $0.22 · 20 q → $0.89

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| ra-rt-01 | cold | ok | correct | ✓ | 4/4 | 2.9 | 3.8 | 6.3 | $0.0378 |
| ra-rt-02 | warm | ok | incorrect | ✓ | 3/3 | 3.0 | 3.5 | 5.4 | $0.0409 |
| ra-rt-03 | warm | ok | incorrect | ✓ | 3/3 | 3.2 | 3.6 | 5.4 | $0.0425 |
| ra-rt-04 | warm | ok | correct | ✓ | 3/3 | 3.7 | 4.4 | 5.4 | $0.0452 |
| ra-rt-05 | warm | ok | correct | ✓ | 4/4 | 3.0 | 3.4 | 5.3 | $0.0405 |
| ra-rt-06 | warm | ok | partially_correct | ✓ | 4/4 | 3.4 | 4.1 | 7.4 | $0.0592 |
| ra-rs-01 | warm | ok | partially_correct | ✓ | 3/3 | 2.4 | 3.2 | 4.7 | $0.0301 |
| ra-rs-02 | warm | ok | correct | ✓ | 2/2 | 2.9 | 3.5 | 4.8 | $0.0334 |
| ra-rs-03 | warm | ok | correct | ✓ | 3/3 | 3.6 | 4.3 | 5.8 | $0.0299 |
| ra-rs-04 | warm | ok | correct | ✓ | 3/3 | 3.4 | 3.8 | 5.3 | $0.0842 |
| ra-rs-05 | warm | ok | correct | ✓ | 2/2 | 3.0 | 3.7 | 5.2 | $0.0360 |
| ra-rs-06 | warm | ok | correct | ✓ | 3/3 | 3.3 | 3.8 | 5.0 | $0.0345 |
| ra-n1 | warm | ok | correct | ✓ | 5/5 | 3.6 | 4.0 | 6.4 | $0.0480 |
| ra-n2 | warm | ok | correct | ✓ | 3/3 | 3.3 | 3.9 | 5.4 | $0.0403 |
| ra-n3 | warm | ok | correct | ✓ | 3/3 | 3.7 | 4.1 | 6.6 | $0.0513 |
| ra-n4 | warm | ok | correct | ✓ | 3/3 | 4.9 | 5.5 | 7.3 | $0.0399 |
| ra-n5 | warm | ok | correct | ✓ | 2/2 | 2.9 | 3.5 | 6.0 | $0.0596 |

## Rulebooks sent

| Id | Books in play | PDF sent | Confidence | Cited |
|---|---|---|---|---|
| ra-rt-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.9 |
| ra-rt-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Law of Root p.3 |
| ra-rt-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.10 |
| ra-rt-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.3, Learning to Play p.6 |
| ra-rt-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.15, Walkthrough p.9 |
| ra-rt-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.5, Law of Root p.6, Learning to Play p.12 |
| ra-rs-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.11, Riverfolk p.3 |
| ra-rs-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.12, Riverfolk p.5 |
| ra-rs-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.4 |
| ra-rs-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.17, Marauder p.7, Marauder p.9 |
| ra-rs-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Homeland p.3 |
| ra-rs-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Rootbotics p.2, Law of Rootbotics p.12 |
| ra-n1 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.6, Learning to Play p.13 |
| ra-n2 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.13, Underworld p.2 |
| ra-n3 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.15, Law of Root p.2 |
| ra-n4 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.9, Walkthrough p.11 |
| ra-n5 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.16 |

## Misses

**ra-rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **incorrect**: The question is about a tie with the cats (Marquise), not the Eyrie. The expected ruling is that nobody rules a tie, which the assistant gets right in its reasoning. But the verdict adds a condition, 'unless the pieces are warriors or buildings', which is garbled. It also omits the Eyrie exception (Lords of the Forest, 7.2.2), where the Eyrie rule a tied clearing if they have a piece there. The user's faction is not stated, so the Eyrie exception is a key part of the expected answer. The assistant never mentions it, and its headline verdict is confusingly worded and effectively wrong. Its branches focus on tokens and pawns instead of the Eyrie rule.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it unless the pieces are warriors or buildings. (inferred)

**ra-rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The ruling gets the outcome wrong. The rulebook (4.2.1) says you must rule the origin clearing, the destination clearing, or both. The question asks whether the player can move between two clearings the cats rule, and the player is not the cats. The cats being the ruler of both means the player rules neither, so the move is not allowed. The assistant treats the cats' rule as satisfying the requirement, which is the opposite of the expected answer (No).
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, ruling both clearings satisfies the move requirement. (stated)

**ra-rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **partially_correct**: The assistant gets the core rule right: to move you must rule the origin or the destination, and the cats can leave a tied clearing only if they rule the destination. But it muddles the tie rule. It says 'Only if the Eyrie rule it' as a way for the cats to move, which is wrong because the Eyrie ruling the clearing does not let the cats move. It also says the Eyrie rule a tied clearing only if they have a piece there, which is true but is presented as the main condition, and it never plainly says that no one rules on a tie, unless the cats are the Eyrie. The 'Lords of the Forest' branch (if you are the Eyrie, you rule the tie) is missing as a branch for the player. The verdict is therefore muddled even though the branches are mostly right.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Only if the Eyrie rule it or the destination is ruled by you. (inferred)

**ra-rs-01** — I'm playing the Lizard Cult. Can I use a bird card as wild to pay for a ritual?
- judge **partially_correct**: The core answer matches: bird cards are not wild for Cult rituals (Hatred of Birds, 10.2.2), and the Riverfolk page repeats it. But step 3 adds unsupported details. It says a bird card 'matches only bird clearings, if any exist', which the pages do not state. It also says the bird card's 'one use is Sacrifice', which is wrong because Sacrifice is one of several rituals and the pages do not say birds are limited to it. These errors are extra to the main ruling, so the verdict is mostly right but not fully.
  - expected: No: bird cards are not wild for Lizard Cult rituals (Hatred of Birds).
  - got: No, bird cards are not wild for Cult rituals. (stated)

