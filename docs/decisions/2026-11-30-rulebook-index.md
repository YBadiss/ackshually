# Answers through a rulebook index; books kept on disk

Superseded in part by [2026-12-06-whole-books-cached](2026-12-06-whole-books-cached.md): sets of books up to 90,000
tokens no longer go through the router.

**Decision:** Each book gets a rule index once, after upload and OCR: Haiku reads the PDF (page images included) and
writes each page's topics and what its pictures show. Each set of books gets a table-talk glossary written by Sonnet
from its own knowledge of the game. When several books are in play, a Haiku router reads the index and glossary and
picks the pages; they go to the answer model as text with the figure notes, and a `not_covered` answer is asked again
with the PDF. A single book that fits whole still goes as the PDF. Books, OCR outcomes, indexes and glossaries live on
the server's disk for 90 days after last use, not only in memory for 2 hours.

**Why:** Root with its add-ons (8 books, 156 pages) took 7.0 / 9.1 s to step 1 (median / p90), 12–36 s in real use,
and $0.18 a question; through the index it takes 3.8 / 3.9 s and $0.044, with the right page sent 17/17 and no
accuracy loss (13 + 2 partial vs 14, 2 wrong vs 3). Embeddings and BM25 found fewer right pages than the router; a
Sonnet router was no better and 15× the cost. A single book as text is faster (2.7 s) but got one question wrong every
time, so it stays a switch (`INDEX_WHOLE_TEXT=1`). Keeping books on disk ends the evening re-uploads (books died after
2 h and on every deploy) and the 9 s re-parse of joined books. Details: [docs/index-report.md](../index-report.md).

**Replaces:** the remaining open question of [2026-11-21-speed-fewer-pages](2026-11-21-speed-fewer-pages.md)
(page selection was only used for sets over 22 MB) and the "rulebooks in memory only" rule of the server.
