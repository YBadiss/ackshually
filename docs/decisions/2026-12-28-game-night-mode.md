# Game Night: ask out loud, hear the answer

*Partly superseded by [2027-01-02-one-ask-screen](2027-01-02-one-ask-screen.md): no separate mode any more. The button, the voice and the hearing stay.*

**Decision (owner, 2026-12-28):** a mode for the phone in the middle of the table (S18, #187): one big button to hold, the
answer spoken, and the details only on demand (Show Me). iPhone and iPad only: the web has no microphone.
*(Since then it does: [2027-01-01-game-night-on-the-web](2027-01-01-game-night-on-the-web.md).)*

- **Hold, not silence detection:** a table is too noisy to tell when a question ends.
- **Verdict, then one sentence of why.** (Superseded by [2026-12-30-game-night-spoken-answer](2026-12-30-game-night-spoken-answer.md).) The why is its own field, `spoken_reason`, streamed before the steps and only asked
  for by Game Night (`spoken: true` on `/v1/answer`). Answers to read keep exactly the same prompt, so their evals
  still hold. The cost: Game Night has its own prompt cache, so using both on the same book within an hour pays for reading
  the book twice.
- **The system's voice:** free, on the device, in French too. A paid voice only if it sounds too robotic. *Superseded by
  [2026-12-29-game-night-google-voice](2026-12-29-game-night-google-voice.md): it did.*
- **It listens in the app's language** (2026-12-29), the one it answers in, not the rulebook's: a table can play in French
  with English rules. The recognizers need a language before they start, so it isn't guessed from the question.
- **It is an ordinary session:** same books, history and sync. It takes the viewer's place rather than being a screen of its own.

**Replaces:** the "Read-aloud" note in S12 (off by default, toggled in ⋯).
