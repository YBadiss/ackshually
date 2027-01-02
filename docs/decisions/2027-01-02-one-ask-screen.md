# One screen to ask, one short answer

**Superseded by [2027-01-02-talk-and-rules.md](2027-01-02-talk-and-rules.md)** for the screens; "The rules behind" stay.

**Decision (owner, 2027-01-02):** opening a game goes straight to a screen where you ask. Typed or asked out loud, the answer is
the same short one, told by the meeple, and See the Rule is one tap behind it. Sessions, Let's Play and Game Night are gone from
what people see. iPhone, iPad and web alike. Mockup: [one-ask-screen.html](../design/explorations/one-ask-screen.html).

**Why:** a first user didn't understand "Let's Play", "Game Night" or "session", expected only "ask a question", and was left with
three empty sessions after trying the buttons.

## The screens
- **Ask** (a tap on a game): the meeple and its speech bubble, and the ask bar. Game name as the title, with the add-ons in play
  under it when the game has add-ons. Three buttons on top, the same everywhere: the rulebook, past questions, game settings.
- **The ask bar** is the same on every screen: camera, text, and a red mic on its right that is a bit taller than the bar. Hold the
  mic to ask and let go to send; a tap starts too, and another sends. With text typed, the mic is the send button. Photos wait in
  the bar and go with the question, typed or said.
- **The short answer** is the engine's `spoken_answer` (an older answer without one: its verdict), in the bubble under the question.
  Asked out loud, it is also said. The speaker button says it, or hushes it, either way. The meeple shrinks as the answer grows.
- **See the Rule · p. 12** opens the rulebook with the verdict, the steps and their highlights, as before. It reads See the Count when
  points were counted and See the Steps for a long list of steps; there is no button when the answer only asks for something missing.
- **The rulebook:** the meeple is small, inside the panel on the left, never over the page. Asking from here puts the next short answer
  in the panel; the page doesn't move until See the Rule.
- **Past questions:** every question of the game, newest first, by day.
- **Game settings:** add-ons, rulebook language, books (add, rename, core or add-on, remove), rename, export, delete.

## The rules behind
- **A question follows the answer on screen.** With none on screen, or with other books than it was asked with, it starts a new
  conversation. Opening a game within 4 hours of its last question brings that answer back; later, the screen is fresh.
- **Nothing is saved until an answer is.** So no empty entries.
- **Changing the add-ons or language applies from the next question.** An old answer keeps showing the books it was asked with.
- **The stored data doesn't change.** A conversation is still saved as a `GameSession`, so older app versions and the sync keep working.
- **Every answer asks for `spoken_answer`**, so typing and talking share one prompt and one prompt cache. `aloud` tells the server
  which were asked out loud, for the spend by use.

- **What a question follows:** the conversation up to the answer on screen, not what was asked after it. Going back to an older
  answer and asking from there starts again from that answer.
- **On the web** the same, and: the space bar holds the mic, My Games has no Continue card.

**Given up:** the rulebook as the first thing on screen, and dictating into the text field with our own mic (the keyboard's still does it).
Distilling a session's memories when it ends (#51) has no ending to hook on to any more.

**Replaces:** [2026-11-28-sessions](2026-11-28-sessions.md), and the separate mode of [2026-12-28-game-night-mode](2026-12-28-game-night-mode.md)
and [2027-01-01-game-night-on-the-web](2027-01-01-game-night-on-the-web.md) (their rules for the button, the voice and the hearing stay).
