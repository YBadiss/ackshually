# Removing a rulebook removes the server's copy only when nobody else has it

**Decision** (#132):
- The server records who has each book (`book_claims`: book sha256, session subject), when a subject uploads it, checks
  for it (`HEAD`/`GET`) or asks a question about it.
- `DELETE /v1/rulebooks/<sha256>` gives up the caller's claim only. The files (PDF, OCR outcome, rule index) go, and OCR
  still running stops, when the last claim is given up. It still answers 204, so the app doesn't change.
- Books still expire after 90 unused days, and their claims go with them. Leaving the in-memory store changes no claim.
- **Books from before this change** have owners nobody recorded. They get an `unknown` claim the first time they are used
  or deleted, so no `DELETE` ever removes them, even from a device that used them since: they only expire.
- **Late requests:** the app can go on polling a book's status after removing it, until its OCR is over. So a `GET`
  records a first claim but doesn't bring back one that was given up; `HEAD`, `PUT` and questions do (the app sends a
  `HEAD` when it opens a book, which is what makes Undo work). A book removed while its upload is being processed isn't
  kept.

**Why:** the server keeps one copy per PDF. One person removing a game, or just cancelling an import, removed it for
everyone: their next question uploaded the book again, and its OCR and rule index (paid) ran again.

**Known limits:** all of these only keep a file until it expires. A reinstalled app is a new subject, so its old claims
stay. nginx passes an upload on once it has all of it, so cancelling an import mid-upload sends the `DELETE` first and
the upload then claims the book.

**Replaces:** `DELETE` removing the book for everyone (`2026-11-28-answer-engine-on-server.md` otherwise stands).
