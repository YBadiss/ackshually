# Add Rulebooks asks before discarding edits

**Decision:** A swipe down cancels until something is changed (`ImportBatch.hasEdits`); after that the sheet can't be swiped away and Cancel asks ("Discard These Rulebooks?").

**Why:** #31: a stray Cancel lost a sorted batch. HIG › Sheets; Mail and Calendar do the same.
