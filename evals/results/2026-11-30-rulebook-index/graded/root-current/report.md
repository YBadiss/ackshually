# Bench report

engine: TypeScript (Engine/, index-eval)
strategy: current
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
| Verdict correct — **LLM judge** | 14/17 (82%) (+0 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 15/17 (88%) |
| Quotes matched on claimed page | 54/54 (100%) (+0 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 17/17 (100%) |
| Figure boxes sane (inside page, not degenerate/whole page) | – |
| Verdict time median / p90 (s) | 5.6 / 6.9 |
| Step 1 ready median / p90 (s) | 6.2 / 7.7 |
| Step 1 within 5 s | 1/17 (6%) |
| Total answer cost | $0.167 (judge extra: 77599 in / 2401 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 1 | 5.2 / 5.2 | 5.3 / 5.3 | 5.5 / 5.5 | 6.1 / 6.1 | 6.1 / 6.1 | 8.8 / 8.8 |
| warm | 16 | 5.7 / 6.6 | 6.0 / 6.8 | 6.1 / 7.1 | 6.8 / 7.7 | 6.8 / 7.7 | 8.6 / 10.4 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 1 | 4 | 0 | 43598 | 620 | $0.0106 |
| warm | 16 | 4 | 0 | 43568 | 540 | $0.0098 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.05 · 20 q → $0.20

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| ra-rt-01 | cold | ok | correct | ✓ | 4/4 | 5.5 | 6.1 | 8.8 | $0.0106 |
| ra-rt-02 | warm | ok | correct | ✓ | 3/3 | 5.2 | 5.9 | 9.6 | $0.0114 |
| ra-rt-03 | warm | ok | incorrect | ✗ | 2/2 | 6.9 | 7.7 | 9.8 | $0.0095 |
| ra-rt-04 | warm | ok | correct | ✓ | 3/3 | 4.8 | 5.2 | 6.5 | $0.0088 |
| ra-rt-05 | warm | ok | correct | ✓ | 3/3 | 4.3 | 5.0 | 6.7 | $0.0092 |
| ra-rt-06 | warm | ok | incorrect | ✓ | 3/3 | 4.3 | 5.1 | 7.4 | $0.0089 |
| ra-rs-01 | warm | ok | correct | ✓ | 3/3 | 5.3 | 6.1 | 7.6 | $0.0086 |
| ra-rs-02 | warm | ok | correct | ✓ | 3/3 | 4.9 | 5.8 | 7.3 | $0.0091 |
| ra-rs-03 | warm | ok | correct | ✓ | 4/4 | 4.5 | 5.3 | 7.3 | $0.0091 |
| ra-rs-04 | warm | ok | correct | ✓ | 3/3 | 6.1 | 6.8 | 8.4 | $0.0083 |
| ra-rs-05 | warm | ok | correct | ✓ | 3/3 | 7.6 | 7.9 | 9.8 | $0.0091 |
| ra-rs-06 | warm | ok | correct | ✓ | 3/3 | 6.7 | 7.6 | 8.6 | $0.0091 |
| ra-n1 | warm | ok | correct | ✓ | 6/6 | 6.9 | 7.4 | 10.2 | $0.0106 |
| ra-n2 | warm | ok | correct | ✓ | 3/3 | 5.6 | 6.2 | 7.6 | $0.0088 |
| ra-n3 | warm | ok | correct | ✓ | 3/3 | 6.7 | 7.4 | 10.1 | $0.0113 |
| ra-n4 | warm | ok | correct | ✓ | 3/3 | 7.1 | 7.7 | 10.4 | $0.0108 |
| ra-n5 | warm | ok | incorrect | ✗ | 2/2 | 6.4 | 7.1 | 11.9 | $0.0137 |

## Rulebooks sent

| Id | Books in play | PDF sent | Confidence | Cited |
|---|---|---|---|---|
| ra-rt-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.4, Learning to Play p.9 |
| ra-rt-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.12, Learning to Play p.3 |
| ra-rt-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | not_covered | Learning to Play p.3, Law of Root p.10 |
| ra-rt-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.6 |
| ra-rt-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.15 |
| ra-rt-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.12, Learning to Play p.11, Walkthrough p.15 |
| ra-rs-01 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.11, Riverfolk p.3, Law of Root p.12 |
| ra-rs-02 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.12, Riverfolk p.5 |
| ra-rs-03 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.15, Underworld p.4 |
| ra-rs-04 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.17, Marauder p.7 |
| ra-rs-05 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.19, Homeland p.3 |
| ra-rs-06 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Rootbotics p.2, Law of Rootbotics p.7 |
| ra-n1 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Learning to Play p.13, Learning to Play p.12 |
| ra-n2 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.13, Underworld p.2 |
| ra-n3 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Marauder p.2, Law of Root p.2 |
| ra-n4 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | stated | Law of Root p.9, Law of Root p.10 |
| ra-n5 | Law of Root + Learning to Play + Walkthrough + Riverfolk + Underworld + Marauder + Homeland + Law of Rootbotics | 59.7 MB | inferred | Learning to Play p.12, Law of Root p.6 |

## Misses

**ra-rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **incorrect**: The pages do state the rule (Law of Root 4.2.1: you must rule the origin clearing, destination clearing, or both; Learning to Play p.5 repeats it). So the answer is covered. If the Cats rule both clearings, you rule neither and cannot move. The assistant said it was not covered and gave no ruling, so it does not match the expected 'No'.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Unclear: the movement and rule requirements are not on these pages. (not_covered)
- cited pages [10, 35] don't include an expected page

**ra-rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The assistant says the cats can move out because the Eyrie rule the tied clearing and the pages impose no origin restriction. That is wrong. Rule 4.2.1 says you must rule the origin clearing, the destination clearing, or both. The pages the assistant said were missing are in fact shown. On a tie, nobody rules the origin for the cats, so the move is allowed only if the cats rule the destination. The Eyrie's Lords of the Forest ability applies only to the Eyrie, not to other factions. The assistant's outcome is the opposite of the expected ruling: it says yes unconditionally, while the correct answer is yes only if you rule the destination.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Yes, you can move out; the tied Eyrie rule it. (inferred)

**ra-n5** — rats evening, I've got 3 spots with my guys and no one else in them, how many points?
- judge **incorrect**: The question is about the Underworld Hundreds ("rats"), whose Evening Oppress step scores 2 points for 3 or 4 ruled clearings with a Hundreds piece and no enemy pieces. The assistant instead assumed the Eyrie and gave a roost-track value of about +2 or +3, with a branch saying no clearing-count scoring exists. That is the wrong faction and the wrong rule, and it never states the 2-point Oppress outcome.
  - expected: 2 points (Oppress): 3 or 4 ruled clearings with a Hundreds piece and no enemy pieces score two; it must be clearings the Hundreds rule.
  - got: You score the value on your rightmost empty roost space. (inferred)
- cited pages [6, 44] don't include an expected page

