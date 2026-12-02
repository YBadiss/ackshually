# Answers in the app's language (#102)

**What prompted it:** the owner reported that asking questions during a session gave answers in English, and asked
for the prompts to be part of what we translate.

**Change:** the app sends its own language with each question (`language` on `/v1/answer`; `answerLanguage` in Core).
The engine adds one line at the end of the system prompt: "Write the answer in French: restated_question, verdict,
step titles and texts, branch conditions and verdicts, and assumptions, whatever the language of the rulebook or the
question. Quotes stay copied verbatim from the rulebook, in its own language: never translate them."
- The rest of the prompt stays in English: one prompt to tune and evaluate, not one per language.
- With no language (evals, older apps), the prompt is byte for byte what it was.

**Set:**
- M1's Power Grid, Root (Learning to Play) and Azul questions: 21 in all, with one follow-up.
- Asked in English (`questions/m1.json`).
- Asked in French (`questions/m1-fr.json`, translated for this set): same expected verdicts and pages, on the English
  rulebooks.
- Engine path (`npm run engine -- run`, Sonnet 5.5, effort low, whole PDF), graded by `bench judge` (Sonnet).
- Answer language is the stopword detector of `Server/src/language.ts`, run on each answer's restated question,
  verdict and step titles and texts.

| Run | Questions | App language | Answer in French | Verdict correct (judge) | Quotes matched | Verdict median | Answer cost | Judge cost |
|---|---|---|---|---|---|---|---|---|
| fr-before | French | none (before) | 21/21 | 19/21 (+2 partial) | 64/66 | 5.4 s | $0.66 | ~$0.16 |
| fr-after | French | French | 21/21 | 19/21 (+1 partial) | 65/66 | 4.9 s | $0.66 | ~$0.16 |
| en-q-before | English | none (before) | 0/21 | 20/21 | 65/67 | 4.1 s | $0.19 | ~$0.16 |
| en-q-fr | English | French | **21/21** | 18/21 (+2 partial) | 63/65 | 4.0 s | $0.22 | ~$0.16 |

**Notes on the table:**
- The French runs cost more than the English ones because they were the first two runs, with cold prompt caches.
- Every quote in every run stayed in English, the rulebook's language.
- **Judge cost:** about 65k input and 3k output tokens per run, on Sonnet.

Also run once: the 21 French questions through a local server (the app's real path: `/v1/answer`, the page index
and glossary, Sonnet) with no language. All 21 answers came back in French. Cost: about $0.30, estimated from the
server's per-answer log lines (about $0.01 each) plus building the index and glossary. The per-answer costs weren't
recorded in the output file.

**Total for this eval:** about **$2.9** (answers $1.73, judging ~$0.65, server run ~$0.30).

## What it shows

- **French questions already get French answers**: 21/21 without the new line, on both the engine and the server
  paths. So the owner's English answers come from questions in English (typed, or dictated with English dictation)
  in an app shown in French: without an instruction, the answer follows the question.
- **With the line, the answer follows the app**: English questions with the app in French get French answers
  (21/21).
  - Quotes stay verbatim in the book's language and still match the page (63/65, as before).
  - Speed is unchanged (4.0 s to the verdict).
  - Cost is unchanged.
- **Correctness:**
  - The same question (rt-06) is wrong in every run.
  - In the English-question, French-answer run, two Root answers are judged partly correct instead of correct.
    Both verdicts are right, but the French wording is less precise ("Personne ne règne, sauf si vous êtes les
    Eyrie"), and the judge compares them with English expected verdicts.
  - French questions with the line: same score as without it (19/21).

## Decision

[2026-12-02 Answers in the app's language](../../../docs/decisions/2026-12-02-answers-in-app-language.md): the
answer is written in the app's language; quotes and highlights stay in the book's.
