# Bench report

engine: TypeScript (Engine/, PDFium)
answer language: fr
model: claude-sonnet-5-5
mode: json
effort: low
questions: questions/m1.json
pages: {"kind":"full"}
judge: (bench judge)


## Summary

| Metric | Value |
|---|---|
| Questions run | 21 (skipped: 0) |
| Failures (timeout / invalid output / API error) | 0 / 0 / 0 |
| Verdict correct — **LLM judge** | 18/21 (86%) (+2 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 20/20 (100%) |
| Quotes matched on claimed page | 63/64 (98%) (+1 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 20/21 (95%) |
| Figure boxes sane (inside page, not degenerate/whole page) | 1/1 (100%) |
| Verdict time median / p90 (s) | 4.0 / 7.2 |
| Step 1 ready median / p90 (s) | 4.8 / 7.8 |
| Step 1 within 5 s | 11/21 (52%) |
| Total answer cost | $0.218 (judge extra: 66903 in / 3037 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 3 | 6.0 / 8.4 | 6.2 / 8.9 | 6.5 / 9.1 | 7.3 / 9.8 | 7.3 / 9.8 | 9.1 / 11.8 |
| warm | 17 | 3.0 / 6.0 | 3.6 / 6.6 | 3.6 / 6.9 | 4.4 / 7.3 | 4.4 / 7.4 | 7.1 / 11.2 |
| followup | 1 | 2.8 / 2.8 | 3.0 / 3.0 | 3.3 / 3.3 | 3.9 / 3.9 | 3.9 / 3.9 | 5.0 / 5.0 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 3 | 4 | 31 | 37430 | 593 | $0.0098 |
| warm | 17 | 4 | 28 | 35987 | 685 | $0.0106 |
| followup | 1 | 4 | 457 | 34730 | 386 | $0.0092 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.01 · 5 q → $0.05 · 20 q → $0.21

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 4/4 | 9.1 | 9.8 | 11.8 | $0.0095 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 3.5 | 4.4 | 7.1 | $0.0103 |
| pg-03 | warm | ok | correct | ✓ | 3/3 | 4.5 | 5.3 | 7.0 | $0.0084 |
| pg-04 | warm | ok | correct | ✓ | 3/3 | 3.3 | 4.0 | 7.8 | $0.0122 |
| pg-05 | warm | ok | correct | ✓ | 2/2 | 3.2 | 4.1 | 5.5 | $0.0080 |
| pg-06 | followup | ok | correct | ✓ | 1/1 | 3.3 | 3.9 | 5.0 | $0.0092 |
| pg-07 | warm | ok | correct | TODO | 2/3 | 3.5 | 4.4 | 6.0 | $0.0084 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 4.9 | 5.7 | 8.1 | $0.0096 |
| rt-01 | cold | ok | correct | ✓ | 2/2 | 6.5 | 7.3 | 9.1 | $0.0114 |
| rt-02 | warm | ok | partially_correct | ✓ | 3/3 | 8.4 | 9.2 | 13.0 | $0.0149 |
| rt-03 | warm | ok | partially_correct | ✓ | 3/3 | 6.9 | 7.3 | 12.1 | $0.0165 |
| rt-04 | warm | ok | correct | ✓ | 4/4 | 6.3 | 7.2 | 9.3 | $0.0122 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 7.2 | 7.8 | 9.7 | $0.0118 |
| rt-06 | warm | ok | incorrect | ✓ | 3/3 | 6.6 | 7.2 | 11.2 | $0.0150 |
| az-01 | cold | ok | correct | ✓ | 4/4 | 4.0 | 4.8 | 7.7 | $0.0086 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 3.4 | 4.1 | 6.1 | $0.0080 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 2.6 | 3.3 | 5.2 | $0.0073 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 2.8 | 3.4 | 6.4 | $0.0092 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 3.6 | 4.0 | 5.6 | $0.0068 |
| az-06 | warm | ok | correct | ✓ | 3/3 +box | 6.5 | 7.4 | 9.5 | $0.0144 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 3.2 | 3.8 | 5.7 | $0.0066 |

## Misses

**pg-07** — Can I lend 20 Elektro to another player and have them pay me back next round?
- step 2 p.6: matched on p.5 (claimed p.6) — “A player may connect to any number of new cities during their turn in this phase, as long as they pay all the building a”

**rt-02** — The cats and I both have 2 pieces in a clearing. Who rules it?
- judge **partially_correct**: The core ruling is right: on a tie nobody rules, except the Eyrie, who rule tied clearings (Lords of the Forest). But the answer is framed as a branch on whether the user is the Eyrie, and it adds a second branch that is wrong. That branch says that if one of your pieces is a token or the Vagabond pawn, the Marquise rule because you have fewer presence. It contradicts the question's premise of 2 pieces each, and the Eyrie could be the Cats' opponent, so the 'only if you are Eyrie' framing is also incomplete. The extra branch is not an invention about the rules, since tokens and the pawn do not add to rule per the glossary. However, the tie scenario already assumes equal presence, so the branch muddles the answer.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Personne ne règne, sauf si vous êtes les Eyrie. (stated)

**rt-03** — can my guys walk from a spot the cats own to another spot the cats also own?
- judge **partially_correct**: The core answer matches the rulebook: you must rule the origin or destination clearing, so if the cats rule both, you cannot move. The Vagabond exception is supported by page 17 (he moves regardless of who rules his clearing). However, the assistant adds an unsupported claim that the Eyrie rule on a tie. Page 5 says that on a tie no one rules, and the assistant's own reasoning contradicts this. The branch also conflicts with its own assumption that the cats have strictly more pieces. It also wrongly says the Marquise can move, although the cats are the Marquise and rule both clearings. So the outcome is right, but the extra branches contain invented or incorrect rules.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Non, sauf si vous êtes le Vagabond : il faut régner sur l'une des deux. (inferred)

**rt-06** — wait can my cats leave a spot where we're tied with the birds
- judge **incorrect**: The assistant's verdict is wrong. The question is whether the Cats can leave a clearing where they are tied with the birds. Per the rulebook, on a tie no one rules the clearing, so the Cats can leave only if they rule the destination. The assistant says "Oui" outright, which does not match the expected ruling that the move is allowed only if the Cats rule the destination. It also assumes the birds player is the Eyrie, a faction the question does not name, and treats that as the default case. In that case the Eyrie rules the tied clearing, so the Cats do not rule it. The assistant's reasoning does note that the destination must be ruled, but the headline verdict leads with a misleading yes and attributes it to the Eyrie ruling the tie. The assistant also does not give the main ruling, which is that on a tie no one rules the starting clearing for the Cats. It treats the Eyrie branch as the default case rather than as a branch.
  - expected: Only if you rule the clearing you move to: on a tie no one rules your starting clearing (for you), so it can't be the one that lets you move. Branch: if you are the Eyrie, you rule tied clearings (Lords of the Forest).
  - got: Oui, car l'Eyrie gouverne l'égalité, mais la destination doit être gouvernée. (inferred)

