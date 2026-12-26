# One glossary per book, not per set of books

**Decision** (26 December 2026): the table-talk glossary ("rats" → Lord of the Hundreds) is written for each PDF, right
after its page index, and kept with it. Books played together have theirs merged: a word means what the first book says
(the app lists the core book first), and the same rulebook term is one entry.

**Why:** it's simpler. Everything the server works out now belongs to a PDF: made once, shared by everyone who has that
PDF, saved and restored with it. Per set, every combination of books, and every title given to the game, paid for its own
glossary, which was kept only on the disk. It's also ready before the first question more often.

**What to watch:** an early trial with one glossary per book gave "rats → Knaves" (index report, section 2). That one was
written by Haiku from the book alone. This one is written by Sonnet from what it knows of the game, and is told to leave out
words that belong to another book. Answers were **not** compared before and after with the Root question sets; to do so:
`npm run engine -- conv-eval` or `index-eval` in `Engine/` (they use the new glossaries).

**Books from before** keep their page index and get a glossary the next time they're used. The old `glossary-<key>.json`
files are no longer read; the server deletes them as they expire.

**Replaces:** the glossary per set of books, built during its first answer (index report, section 3).
