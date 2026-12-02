# Answers in the app's language

*Amends [2026-12-01 Game language per book](2026-12-01-game-language-per-book.md) and
[2026-12-01 App in French](2026-12-01-app-in-french.md): there, "the answer follows the question's language".*

**Decision (owner, 2026-12-02, #102):**
- **The answer is written in the app's language**, whatever language the question or the rulebook is in. That
  covers the restated question, the verdict, the step titles and texts, the branches and the assumptions.
- **How:** the app sends its language with each question (`language` on `POST /v1/answer`; `AnswerRequest.answerLanguage`
  in Core, also used by the direct Claude provider). The engine adds one line to the end of the system prompt
  (`languageRule` in `Engine/src/answer/prompts.ts` and Core's `Prompts`).
- **Quotes and highlights stay in the book's language**, copied verbatim, so they still match the page.
- **The prompts stay in English.** We don't translate them: one prompt is tuned and evaluated, and the model follows a
  one-line language instruction (see the eval below).
- **No language** (evals, apps from before this change): the prompt is exactly what it was.

**Why:**
- The owner saw answers in English while playing in French.
- On the eval, French questions already got French answers. The English ones came from questions in English (typed,
  or dictated with English dictation) in an app shown in French.
- With the line, every English question got a French answer when the app is in French (21/21, from 0/21).
- Quotes stayed in English and kept matching (63/65), at the same speed and cost.
- Eval: [2026-12-02 answer-language](../../evals/results/2026-12-02-answer-language/README.md).

**What it replaces:** "the answer itself follows the question's language".

**Open:**
- The app only has English and French for now, so the app's language is one of those.
- A player who wants answers in another language than the app's can't choose one yet.
