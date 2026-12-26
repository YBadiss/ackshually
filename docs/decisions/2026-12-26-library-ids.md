# Games get their own id, and books are named after their contents

**Decision** (#141, 26 December 2026): on the iPhone, a game's id is random (a UUID) and a book's file is named after the
fingerprint (sha256) of the PDF that was picked. Libraries from before are converted once, at the first launch.

**Why:** games and books were known by file names. Two devices can both have a `rules.pdf`, so their libraries couldn't
be put together. The server already knows a book by its fingerprint.

**How the conversion stays safe:**
- The new list of games is written last, in one step. Until then the old one and its files are untouched, so if the app
  is closed halfway or a check fails, the old library is used and the next launch tries again.
- PDFs are renamed, never copied or deleted. The old list and sessions stay in `Rulebooks/Before Ids`, to be removed once
  sync has shipped.
- Every session and answer is read back and compared before the old ones go.

**What changes with it:**
- The same PDF in two games is one file, deleted when no game has it. Twice in the same game is one book.
- A picked file keeps its own name during the review, because the sorting suggestion reads it, and is renamed at Add.
- The name stays when the server's OCR'd copy replaces the file. A copy that had already replaced it is named after the
  copy, since the original is gone.
- A past answer can refer to a book removed since. Nobody can know its fingerprint, so it gets a made-up one.
- The sample keeps its names: it's generated on each device and will never be synced.

**Replaces:** "ids are the old file names" from the several-rulebooks work.
