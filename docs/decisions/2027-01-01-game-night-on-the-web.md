# Game Night on the web

*Partly superseded by [2027-01-02-one-ask-screen](2027-01-02-one-ask-screen.md): no separate mode any more. The button, the voice and the hearing stay.*

**Decision (owner, 2027-01-01):** Game Night (S18) is on the web too, in any recent browser (#204). The page records while the
button is held, our server has Google write the question down, Claude answers as in the app, and the same Google voice says it.

- **Google hears, Claude answers.** Only the hearing is new. Answers keep the engine, prompts, quotes and evals they have.
- **Gemini Transcribe 1.** In [a trial](../../evals/results/2027-01-01-hearing/README.md) of 20 questions it was the fastest (0.5 s),
  got 20 of 20 in a quiet room and 19 in a noisy one, and never made up a question. Gemini Helium heard better with someone
  talking as loud as the asker (20 against 13), but turned silence and background talk into questions nobody asked. To compare
  again at a real table.
- **The game's words are hints** (its title and glossary). Without them, 15 of 20 in a quiet room instead of 20.
- **A whole recording, not a live stream.** Live was right as often and about 0.2 s faster: not worth a connection held open.
- **Recordings are never kept or logged by us.** Google doesn't train on them and keeps them up to 55 days to check for abuse; the
  privacy page says so.
- **The key is the server's only**, and a different one from the voice's: Google asks for that. Recordings are limited in size and
  number, and count in the daily limit.
- **Google's terms** don't allow Gemini in apps likely to be used by people under 18. The owner accepts this: the app answers
  questions about rulebooks people own, and isn't made for children.
- **Not the browser's own recognition:** missing in some browsers, and it doesn't know the game's words.
- **The same rules as the iPhone** for the button, the waiting words and the voice. When one changes, so does the other.

**Cost:** about $0.0002 a question for the hearing, on top of the voice ($0.002 a line) and the answer.

**Replaces:** "No microphone on the web for now" in [2026-12-27-web-and-iphone-in-line](2026-12-27-web-and-iphone-in-line.md), and
"iPhone and iPad only" in [2026-12-28-game-night-mode](2026-12-28-game-night-mode.md).
