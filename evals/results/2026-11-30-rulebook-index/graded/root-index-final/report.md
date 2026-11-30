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
| Evidence page correct (where expected pages known) | 16/17 (94%) |
| Quotes matched on claimed page | 53/53 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 17/17 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 3.3 / 3.4 |
| Step 1 ready median / p90 (s) | 3.8 / 3.9 |
| Step 1 within 5 s | 17/17 (100%) |
| Total answer cost | $0.754 (judge extra: 73169 in / 2544 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 1 | 3.1 / 3.1 | 3.4 / 3.4 | 3.4 / 3.4 | 3.9 / 3.9 | 3.9 / 3.9 | 5.6 / 5.6 |
| warm | 16 | 2.7 / 3.0 | 3.3 / 3.4 | 3.3 / 3.4 | 3.7 / 3.9 | 3.8 / 3.9 | 5.4 / 6.4 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 1 | 4 | 7317 | 0 | 439 | $0.0340 |
| warm | 16 | 4 | 9925 | 0 | 492 | $0.0450 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.03 · 5 q → $0.21 · 20 q → $0.89

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| ra-rt-01 | cold | ok | correct | ✓ | 3/3 | 3.4 | 3.9 | 5.6 | $0.0340 |
| ra-rt-02 | warm | ok | incorrect | ✓ | 3/3 | 3.3 | 3.7 | 6.2 | $0.0399 |
| ra-rt-03 | warm | ok | incorrect | ✓ | 3/3 | 2.9 | 3.4 | 4.8 | $0.0482 |
| ra-rt-04 | warm | ok | correct | ✓ | 4/4 | 3.3 | 3.9 | 5.4 | $0.0433 |
| ra-rt-05 | warm | ok | correct | ✓ | 3/3 | 2.8 | 3.3 | 4.7 | $0.0453 |
| ra-rt-06 | warm | ok | correct | ✗ | 3/3 | 3.5 | 4.0 | 6.8 | $0.0639 |
| ra-rs-01 | warm | ok | correct | ✓ | 3/3 | 3.4 | 3.9 | 5.3 | $0.0308 |
| ra-rs-02 | warm | ok | correct | ✓ | 2/2 | 3.3 | 3.9 | 5.4 | $0.0363 |
| ra-rs-03 | warm | ok | correct | ✓ | 3/3 | 3.2 | 3.8 | 5.4 | $0.0373 |
| ra-rs-04 | warm | ok | correct | ✓ | 3/3 | 2.4 | 3.0 | 4.7 | $0.0676 |
| ra-rs-05 | warm | ok | correct | ✓ | 3/3 | 3.0 | 3.6 | 5.1 | $0.0367 |
| ra-rs-06 | warm | ok | correct | ✓ | 3/3 | 2.7 | 3.1 | 4.3 | $0.0465 |
| ra-n1 | warm | ok | correct | ✓ | 4/4 | 3.3 | 3.7 | 5.8 | $0.0476 |
| ra-n2 | warm | ok | partially_correct | ✓ | 3/3 | 2.9 | 3.7 | 4.8 | $0.0271 |
| ra-n3 | warm | ok | correct | ✓ | 4/4 | 3.2 | 3.9 | 5.9 | $0.0546 |
| ra-n4 | warm | ok | partially_correct | ✓ | 3/3 | 3.3 | 3.8 | 6.4 | $0.0442 |
| ra-n5 | warm | ok | correct | ✓ | 3/3 | 3.3 | 3.8 | 5.4 | $0.0508 |

## Rulebooks sent

| Id | Books in play | PDF sent | Confidence | Cited |
|---|---|---|---|---|
| ra-rt-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.9 |
| ra-rt-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Law of Root p.3 |
| ra-rt-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.5 |
| ra-rt-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.3, Learning to Play p.6 |
| ra-rt-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.15 |
| ra-rt-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Law of Root p.32, Law of Root p.3, Learning to Play p.13 |
| ra-rs-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.11, Riverfolk p.3 |
| ra-rs-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.12, Riverfolk p.5 |
| ra-rs-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.4 |
| ra-rs-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.17, Marauder p.7, Marauder p.9 |
| ra-rs-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Homeland p.3 |
| ra-rs-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Rootbotics p.2, Law of Rootbotics p.12 |
| ra-n1 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.6, Learning to Play p.13 |
| ra-n2 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Underworld p.2, Law of Rootbotics p.20 |
| ra-n3 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Marauder p.2, Law of Root p.2, Law of Root p.15 |
| ra-n4 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.9, Learning to Play p.19, Walkthrough p.11 |
| ra-n5 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.16, Marauder p.5 |

## Misses

**ra-rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **incorrect**: The assistant says nobody rules a tie, but the question has the user and the cats (Marquise de Cat) tied at 2 pieces each. The base rule is no ruler on a tie, which the assistant states. However, the expected ruling flags that the Eyrie are the exception (Lords of the Forest, 7.2.2) when tied with at least one piece there. The assistant never mentions this exception. The user could be the Eyrie, and the question does not say. The assistant instead assumes only the user and the Marquise are present and gives a flat 'nobody rules it', so the Eyrie exception is missing. This is an important omission, so the answer is only partly right, not fully correct. The stated rule is supported by the pages, but the missing exception matters. It also hedges with an 'inferred' confidence even though 2.5 states the rule directly.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Nobody rules it if both have equal warriors and buildings. (inferred)

**ra-rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The assistant says the move is legal, but the expected ruling is No. The scenario is that the cats rule both clearings and you do not rule either one. Rule 4.2.1 says you must rule the origin, the destination, or both. The assistant misread the question as if the mover ruled the clearings, so its outcome is the opposite of the expected one.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Yes, ruling either clearing is enough, so ruling both works. (stated)

**ra-rt-06** — wait can my cats leave a spot where we're tied with the birds
- cited pages [3, 32, 45] don't include an expected page

**ra-n2** — can my guys go into the moles' burrow?
- judge **partially_correct**: The core outcome is right: non-Duchy pieces can't enter the Burrow. But the assistant says only Duchy 'warriors' can enter, while the rulebook says Duchy pieces generally (non-Duchy pieces cannot be placed or moved in). The Underworld page does say 'only Duchy warriors can enter', so this wording is supported. The assistant also omits that the Duchy always rules the Burrow, which is minor. Its claim that 'Rootbotics rules confirm' is supported by the Drillbit Duchy page. The tunnel-adjacency detail is also supported. Overall the answer matches the expected outcome, so it is essentially correct.
  - expected: No. Only the Underground Duchy's pieces can be placed in or moved into the Burrow; the Duchy always rules it.
  - got: No, only Duchy warriors can enter the Burrow. (stated)

**ra-n4** — does the raccoon pay extra to walk into a spot with guys from a faction he made hostile?
- judge **partially_correct**: The core ruling matches the rulebook (9.2.3.III.b): moving into a clearing with any warriors of a Hostile faction costs an extra boot, even if forced. However, the Glide branch is not supported by the pages. The rulebook text shown does not mention Glide costing no boots, so that claim is invented. The claim about buildings or tokens alone not triggering the cost is consistent with 'any warriors'. The main answer is right, but the unsupported Glide branch undermines it.
  - expected: Yes. The Vagabond must exhaust an extra boot to move into a clearing with any warriors of a Hostile faction (even if forced).
  - got: Yes, he exhausts one extra boot for Hostile warriors. (stated)

