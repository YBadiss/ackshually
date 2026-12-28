# The iPhone's library syncs with the account

**Decision** (#141, 26 December 2026): games, books, sessions and answers on the device are kept in the account. The app
works from its own copy; syncing happens beside it, at launch, when the app comes to the front or leaves it, and two
seconds after a change. Nothing waits for it. What can't be sent goes with the next sync.

- **First launch with an account:** the games already on the phone join it, PDFs included.
- **What is sent:** the device keeps the library as the server last had it (`sync.json`). Whatever differs is sent, field
  by field. Changes from elsewhere are merged the same way, and an edit not sent yet wins over them.
- **Deleting is said, never guessed:** a game deleted here is noted as deleted. One that is only missing (a lost or
  damaged file) comes back from the server.
- **PDFs come when needed:** a new phone gets the list at once, and each game's PDFs when its page is opened. Until then
  its cover is a small picture from the server, then kept on the phone (28 December 2026; it was blank). A download cut off when the app leaves
  starts over when it comes back to that page.
- **Signing out** sends what's left, then removes the games from the phone. If something can't be sent, the app asks
  before losing it. When the server ends the sign-in, nothing is removed: the same person signs in again and goes on.
- **Another account signs in:** the first one's games leave the phone. If some changes weren't sent, they are put away on
  the phone and come back when that person signs in there again.
- **Deleting the account** keeps the games whose PDFs are on the phone.
- **A book keeps its original's fingerprint** on the server too, even when the device only has the server's OCR copy. The
  server accepts another id only for its own copy, or from someone who has the book.
- The sample is never synced.

**Not yet:** a Deleted Games list to restore from, offering to merge two games that share a PDF, and the server saving an
answer by itself when the app is gone (`save`).

**Why:** losing the phone or deleting the app lost everything, and the web version needs the same library.

**Replaces:** the first version of [sign-in first](2026-12-26-sign-in-first.md), where games stayed on the device after
signing out.
