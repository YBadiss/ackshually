# OCR at import; a scan is sorted on the words of its first pages

**Decision:** Every PDF added through S14 (Choose Files, Scan Pages, the share sheet) is uploaded to the server as soon
as the review sheet opens, so the server checks its pages and OCRs the scanned ones while the user reviews. Cancel and
Skip forget it on the server. After Add the app follows the added books until they are read and keeps the OCR'd copy,
with no viewer open. A file with no text on its first 2 pages stays under *Sorting…* ("Reading scanned pages…") until
the server has read those pages: the OCR status (`GET /v1/rulebooks/<id>`) now carries `firstPages`, the words read
on pages 1–2, as soon as they are read (pages are read in order, and asking puts the book first). The sorter (Haiku)
then gets those words as the file's first-pages text. OCR off or failed, or nothing after 90 s: sorted on the name.

**Why:** Owner, 2026-11-29: a scanned Power Grid rulebook landed under *Skipped* ("No text layer, cannot identify
game"), and once added by hand it was only read at its first session. OCR belongs to import; the sheet already has a
waiting state (*Sorting…*, Add disabled), so a scan can wait there for the server rather than be guessed. Waiting for
the first 2 pages (~8 s) instead of the whole book (~1½ min for 20 pages). Considered and dropped: sending Haiku an
image of the first page (immediate, but a second way of reading a book next to the server's OCR, and a guess in the
app at what is a scan).

**Replaces:** in 2026-11-28 Scan Pages, "uploaded at once" now holds for every import, not only scans; in S2, "opening
a book's viewer uploads it" (the viewer still uploads a book the server has forgotten).
