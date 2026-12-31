# Setting up, counting points, and "I need more"

**Decision (owner, 2026-12-31):** besides rulings, the app answers two other kinds of questions, and says so when it can't
answer any. Same question box, same answer sheet, iPhone and web: no new screen, no button, and no extra step that sorts the
question first. The model tells the kind from the question.

- **Setting up** ("How do we set up for 3?"): the verdict is "Ready in 8 steps, for 3 players.", and the steps are everything to do,
  in order, each with its passage. A missing number of players is assumed and said.
- **Counting points,** from a photo or a description: the verdict is the total, then one step per thing that scores, zeros too
  ("Trees: 18"), with what was seen and the rule. What could change the total is under Assumes, with the other total. A follow-up
  corrects one thing ("it's 2 high") and keeps the rest.
- **The total is added up by our code.** The model lists the points first (`scores`), then says the total. A wrong sum is corrected
  before anyone sees or hears it.
- **"I need more"** (`needs_more`): one or two sentences saying what is missing and how to give it, with no steps and no proof line. For
  points with no photo, "can I do that?", nonsense, or a photo that doesn't show it. It is the exception: when a sensible
  guess is possible, it answers and says what it assumed. A clear question the rulebook is silent on is still "The rules don't
  say". It never starts the second, wider search that "The rules don't say" does: the pages aren't what's missing.
- **Bigger photos:** up to 2576 pixels and 3.6 megapixels (was 1568), the most the model sees. On the owner's table, 1568 pixels
  gave the wrong total 3 times out of 3.
- **Closer looks:** in a conversation with photos the model can ask for pieces of them, bigger (`zoom`, up to 8, cut by the server with
  `sharp`). Only there: a tool changes the start of the request, so photo questions have their own prompt cache.
- **Older apps see nothing new:** a client says it knows these kinds (`kinds` on `/v1/answer`). Without it the request to the model is
  what it was.

**Not chosen:** own screens for setup and points (the answer already has the right shape), and questions back with buttons
(assumptions and follow-ups do it).

**Later, if wanted:** Game Night reading a setup one step at a time.

**Replaces:** the 1568 pixels and 1 MB in [2026-12-30-photos-in-questions](2026-12-30-photos-in-questions.md).
