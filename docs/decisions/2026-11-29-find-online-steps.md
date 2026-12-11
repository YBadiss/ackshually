# Find Online in steps: Download, processing, one confirm

**Superseded by:** [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md) (Find Online was removed; ＋ → Search the Web / Paste a Link).

*Amended by [2026-12-01 Icons over text buttons](2026-12-01-icons-over-text.md): the download icon, the system checkmark and icon buttons instead of the labels below.*

**Decision:** Find Online (S15) is one sheet in four steps, each with one action and no label used twice:
1. **Found**: the results, ticked when official and current, with Open in Browser on each row. Nothing is downloaded or
   checked yet. Action: **Download N**.
2. Download N sends the ticked rows, and only those, to the server.
3. **Getting N Books**: each file goes through download → shrink (big files) → read (text layer / OCR of its first
   pages) → sort (core or add-on, and the game), each step shown on its row, two files at a time. No action but Cancel;
   step 4 comes by itself. If some files fail, the rest go on, and step 4 says "2 of 3 ready · 1 failed". If every
   file fails, the step stays, with **Try Again** and **Back to Results**.
4. **Confirm**: the books under one game, each with its cover, first-page text and a Core / Add-on menu; **Add to
   <game>** or **Create New Game** when a game in My Games matches. One button that names its result: **Create Root**
   or **Add 2 Books to Root**. The sheet then closes on the game's page.

Cancel closes the sheet at every step: it stops the search or the processing, and at step 4 discards the copies and
has the server forget them. Step 4 replaces S14 for Find Online and reuses its parts (the book row, the game header,
`ImportBatch`, `LibraryIndex.add`); S14 stays for Choose Files, Scan Pages and shared files.

The server's new `POST /v1/rulebooks/import {url, game, title, role}` streams one line per step for a file and ends
with `ready {id}`; the app then takes the bytes from `GET /v1/rulebooks/<id>/pdf`. No new model call: the game and role
come from the search, confirmed by the server's first-page check.

**Why:** owner feedback on the TestFlight build: Add showed at two steps with two meanings, and after the downloads
nothing happened (the sheet couldn't close, so S14 never opened: fixed in #103). The owner's model is find → download →
processing → one confirm. One sheet removes the hand-off between two sheets that broke; S14's controls (Sorting…,
drag between games, Skip) don't apply to a single game. Proposal with views in light and dark:
`docs/design/explorations/find-online-flow.html` (deleted on 2026-12-08; in git history).

**Replaces:** in 2026-11-29 Find Online, "Add N … then S14 opens with the books grouped under their game" and the app's
use of `POST /v1/rulebooks/fetch` (kept for builds already on TestFlight).
