# Two modes: Talk and Rules

**Decision (owner, 2027-01-02):** a game has two modes, and one button in the top bar to go from one to the other. **Talk** is the
meeple and a microphone: nothing to read but the short answer. **Rules** is the rulebook, the whole answer in writing, and a text
field: nothing is said. iPhone, iPad and web alike.

**Why:** a first user didn't understand "Let's Play", "Game Night" or "session", and expected only to ask. One ask screen replaced them
the same day, and tried to do everything. Its bar had a camera, a text field and a microphone everywhere, its buttons changed
between screens, Back sometimes left the rulebook and sometimes the game, and the screen jumped when a question was asked over an
answer. Out loud at the table and reading the exact rule are two different moments.

## The modes
- **Talk:** the meeple, its speech bubble with the short answer (written and said; the speaker says it again or hushes it), a big
  microphone in the middle (hold it, or tap), and a small camera beside it. No text field, no rulebook.
- **Rules:** the page with its highlights, and one sheet (a column on a wide screen) with the whole answer. At the bottom, a bar with the
  camera, the text and Send. No microphone; nothing is said. Nothing asked yet: only the page and the bar.
- **Asking again in Rules** keeps the same sheet, at the same height: the question and a waiting line take the place of the answer, then
  the new answer fills in.
- **The button** shows where it leads: a book in Talk, a microphone in Rules. It is the only coloured one in the top bar.
- **Back always leaves the game.**

## The rules behind
- **It's one conversation.** The answer on screen is the same in both, and the next question follows it from either.
- **A game opens in the mode used last,** Talk the first time. A past question opens in Rules.
- **Switching in the middle** of an answer loses nothing; going to Rules hushes the voice.
- **A question follows the answer on screen,** up to that answer, not what was asked after it. With none on screen, or with other books,
  it starts a new conversation. Opening a game within 4 hours of its last question brings that answer back; later, it's blank.
- **Nothing is saved until an answer is.** So no empty entries.
- **Changing the add-ons or the language** counts from the next question. An old answer keeps the books it was asked with.
- **The stored data didn't change:** a conversation is still a `GameSession`, so older apps and the sync keep working.
- **Every answer asks for `spoken_answer`,** so both modes share one prompt and one cache. `aloud` tells the server which were asked out
  loud, for the spend by use.

**Given up:** See the Rule, the short answer over the rulebook, the microphone in Rules, and typing in Talk (its button is one tap away).

**Replaces:** one ask screen for everything (the same day), sessions and the game page (2026-11-28), and the separate mode of
[2026-12-28-game-night-mode](2026-12-28-game-night-mode.md) and [2027-01-01-game-night-on-the-web](2027-01-01-game-night-on-the-web.md)
(their rules for the button, the voice and the hearing stay).
