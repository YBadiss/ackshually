# Bench report

engine: TypeScript (Engine/, PDFium)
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
| Verdict correct — **LLM judge** | 19/21 (90%) (+2 partial; 0 not judged) |
| Evidence page correct (where expected pages known) | 19/20 (95%) |
| Quotes matched on claimed page | 64/65 (98%) (+1 found on another page) |
| Quotes matched through fragments (layout-tolerant) / partial | 0 / 0 |
| Answers with every quote matched | 20/21 (95%) |
| Figure boxes sane (inside page, not degenerate/whole page) | 1/1 (100%) |
| Verdict time median / p90 (s) | 5.4 / 10.1 |
| Step 1 ready median / p90 (s) | 5.8 / 10.9 |
| Step 1 within 5 s | 8/21 (38%) |
| Total answer cost | $0.664 (judge extra: 64808 in / 2706 out tokens) |

## Latency by position (seconds, median / p90)

cold = first question on a PDF (cache write) · warm = later new question on the same PDF (cache read) · followup = same session, with conversation context

| Position | n | First token | Restated | Verdict | Step 1 evidence | Step 1 | Full answer |
|---|---|---|---|---|---|---|---|
| cold | 3 | 7.5 / 9.0 | 7.7 / 9.4 | 8.0 / 9.7 | 8.8 / 10.3 | 8.8 / 10.3 | 10.9 / 12.4 |
| warm | 17 | 4.7 / 9.3 | 4.9 / 10.1 | 5.4 / 10.1 | 5.8 / 10.9 | 5.8 / 10.9 | 8.4 / 12.8 |
| followup | 1 | 2.9 / 2.9 | 3.2 / 3.2 | 3.5 / 3.5 | 4.1 / 4.1 | 4.1 / 4.1 | 6.1 / 6.1 |

## Tokens & cost by position (mean per question)

| Position | n | Input (uncached) | Cache write | Cache read | Output | Cost |
|---|---|---|---|---|---|---|
| cold | 3 | 4 | 37394 | 0 | 577 | $0.1554 |
| warm | 17 | 4 | 46 | 35900 | 725 | $0.0110 |
| followup | 1 | 4 | 520 | 34655 | 509 | $0.0106 |

Projected cost per PDF (mean cold + n−1 × mean warm/follow-up, cache kept warm): 1 q → $0.16 · 5 q → $0.20 · 20 q → $0.36

## Per question

| Id | Pos | Status | Judge | Pages | Quotes matched | Verdict s | Step 1 s | Total s | Cost |
|---|---|---|---|---|---|---|---|---|---|
| pg-01 | cold | ok | correct | ✓ | 3/3 | 9.7 | 10.3 | 12.4 | $0.1447 |
| pg-02 | warm | ok | correct | ✓ | 4/4 | 4.1 | 4.9 | 7.2 | $0.0100 |
| pg-03 | warm | ok | correct | ✓ | 4/4 | 5.4 | 5.8 | 8.0 | $0.0090 |
| pg-04 | warm | ok | correct | ✗ | 3/3 | 4.2 | 4.9 | 8.4 | $0.0120 |
| pg-05 | warm | ok | correct | ✓ | 3/3 | 4.5 | 5.1 | 7.0 | $0.0086 |
| pg-06 | followup | ok | correct | ✓ | 2/2 | 3.5 | 4.1 | 6.1 | $0.0106 |
| pg-07 | warm | ok | correct | TODO | 2/3 | 6.3 | 7.5 | 9.0 | $0.0088 |
| pg-08 | warm | ok | correct | ✓ | 3/3 | 4.2 | 5.1 | 7.5 | $0.0096 |
| rt-01 | cold | ok | correct | ✓ | 3/3 | 8.0 | 8.8 | 10.9 | $0.2529 |
| rt-02 | warm | ok | partially_correct | ✓ | 2/2 | 11.7 | 12.5 | 16.1 | $0.0202 |
| rt-03 | warm | ok | partially_correct | ✓ | 3/3 | 11.7 | 12.2 | 15.2 | $0.0189 |
| rt-04 | warm | ok | correct | ✓ | 4/4 | 10.1 | 10.9 | 12.8 | $0.0121 |
| rt-05 | warm | ok | correct | ✓ | 3/3 | 7.3 | 7.9 | 10.1 | $0.0126 |
| rt-06 | warm | ok | correct | ✓ | 3/3 | 7.8 | 8.4 | 11.5 | $0.0139 |
| az-01 | cold | ok | correct | ✓ | 3/3 | 3.0 | 3.8 | 6.1 | $0.0685 |
| az-02 | warm | ok | correct | ✓ | 3/3 | 2.2 | 2.9 | 4.8 | $0.0073 |
| az-03 | warm | ok | correct | ✓ | 3/3 | 2.7 | 3.5 | 5.6 | $0.0071 |
| az-04 | warm | ok | correct | ✓ | 3/3 | 3.7 | 4.4 | 6.4 | $0.0076 |
| az-05 | warm | ok | correct | ✓ | 4/4 | 2.8 | 3.4 | 5.9 | $0.0078 |
| az-06 | warm | ok | correct | ✓ | 3/3 +box | 7.4 | 8.4 | 11.6 | $0.0155 |
| az-07 | warm | ok | correct | ✓ | 3/3 | 7.3 | 7.7 | 9.5 | $0.0068 |

## Misses

**pg-04** — Début de partie : est-ce que je peux construire une maison à Berlin si mon ami en a déjà une là-bas ?
- cited pages [7] don't include an expected page

**pg-07** — Est-ce que je peux prêter 20 Elektro à un autre joueur et qu'il me rembourse au prochain tour ?
- step 1 p.6: matched on p.12 (claimed p.6) — “Each player earns cash from the bank based on the number of cities they power”

**rt-02** — Les chats et moi avons chacun 2 pièces dans une clairière. Qui la contrôle ?
- judge **partially_correct**: The assistant leads with 'Nobody rules it, it's a tie' and supports it with the rulebook's tie rule, but it treats the Eyrie exception only as a branch ('if you play the Eyrie, you rule it'). The Eyrie exception is correct (Lords of the Forest), so that part is fine. However, the Eyrie branch drops the condition that they must have pieces there, and the headline verdict says nobody rules it, which is only true when neither player is the Eyrie. The Vagabond branch is also confused and unsupported: it says the cats control the clearing if the Vagabond's pieces don't count, which contradicts the tie rule. The main answer is right, but the extra branches are partly muddled.
  - expected: Nobody rules it when tied — except the Eyrie, who rule tied clearings where they have pieces (Lords of the Forest).
  - got: Personne ne contrôle cette clairière : c'est une égalité. (stated)

**rt-03** — est-ce que mes gars peuvent aller d'un endroit contrôlé par les chats à un autre endroit que les chats contrôlent aussi ?
- judge **partially_correct**: The main ruling matches: you must rule the origin or destination clearing, so you cannot move between two clearings the Cats rule. But the Vagabond branch ("the Vagabond can move without controlling the clearing") is not supported by the rulebook pages, which say only that "to move, you must rule the clearing" and that forests are the only place the Vagabond alone can enter. That is an invented exception. The assistant also assumes you are not the Cats, which is reasonable, but the Vagabond claim counts as unsupported.
  - expected: No. To move you must rule the clearing you move from or the clearing you move to.
  - got: Non, il faut contrôler au moins l'une des deux clairières. (stated)

