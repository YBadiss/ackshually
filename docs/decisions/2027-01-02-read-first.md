# A book is read before its first question

**Decision (owner, 2027-01-02):** a game can't be asked about until the server has read its books: the rule index is built and the
scanned pages are recognized. There is one way to answer, from a book that has been read. Once per book, for everyone who adds it.

**Why:** answering from a book that isn't indexed sends the whole book to the model: many times the price of a normal question, slower,
and in a long book less precise. Letting questions in early would have meant a queue and a way to tell people their answer is
ready. Reading takes seconds for most books and a couple of minutes for a very long one, so waiting is simpler.

## What people see
- **The meeple flips through a little rulebook.** "Let me read the rules first.", or "283 pages! Let me read it first." for a long
  one, with about how long is left and "Only this once." What it says changes every few seconds.
- **The microphone is grey, or the text bar says "Reading the rules…".** The rulebook can be opened and read meanwhile.
- **The phone knocks** when it's done. Leaving and coming back picks up where it was.
- **It couldn't be read:** it says so, and Try Again starts over.
- **While an answer is worked out** the meeple keeps talking too, a new line every 4 seconds, so it never looks stuck.

## The rules behind
- `GET /v1/rulebooks/<id>` has `reading`: `{state: reading | ready | failed, pages, seconds}`. `seconds` is a guess, for words.
- `/v1/answer` refuses a book that isn't read: 503, code `still_reading`. Apps from before this show its message.
- `POST /v1/rulebooks/<id>/read` tries again. The server tries again by itself, twice, before it says `failed`.
- **A long book is indexed in parts, several at once**, and parts already done are kept when one fails.
- **A long book can't hold up the server:** reading its pages lets other requests through in between, and books wait for their turn.
- A shared book already read by someone else is ready at once.

**Replaces:** answering at once while scanned pages are still being read ([2026-11-28-ocr-on-server-text-layer](2026-11-28-ocr-on-server-text-layer.md);
the OCR itself doesn't change), and sending the whole book while its index is being built ([2026-11-30-rulebook-index](2026-11-30-rulebook-index.md)).
