# Everyone starts with Chess

**Decision:** a new account has one game, **Chess**, with a rulebook we wrote. My Games is never empty the first time, and
the first question can be asked before finding a PDF.

- **The rulebook** (`assets/chess/`): a cover and 7 pages, in English and in French, with our words, our drawings and
  fonts we may ship (OFL). The rules were checked against the FIDE Laws in force; nothing is copied from them. It says
  which rules are for tournaments only. The server ships the PDFs (`Server/src/starter/`).
- **One game, both languages**, the same id in every account. Its title and cover follow the language of the device that
  asks first ("Chess", "Échecs"); the other book is there too.
- **Decided once per account**, by the server, the first time its library is read. No game in the account, and none on the
  phone asking (it says how many it has): Chess goes in. Otherwise nothing, ever: someone who brings their games when they
  sign in finds those, and nothing we added. Existing accounts are decided the same way, so those without a game get it.
- **It's theirs.** Synced, renamed and deleted like any game, and never put back.
- **Three questions to tap** on its page, under "Start an argument". A tap asks for real, in the session under way or a
  new one, and counts in the daily limit. Once asked, a question leaves the list.
- **"Add your first game"** stays next to it until they have a game of their own.
- **Admin:** "Added their own game" doesn't count Chess. Questions about chess count as questions.
- **A new edition** is a new file with a new id; the old PDFs stay, since accounts have them.

**Why:** the first thing people saw was an empty page that asked for a PDF. Everyone knows chess and argues about its
rules, so the answer, and the page that proves it, can be judged at once.

**Accepted:** an app version from before this doesn't say how many games it has, so a phone on one of those that brings
games to a new account gets Chess too. It can be deleted.

**Replaces:** the iPhone's "Try the Sample" (Power Plant Rush), which stays for tests and previews.
