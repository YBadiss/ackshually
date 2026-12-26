# Several books go whole, as one cached block

**Decision (proposed, in review):** When several books are in play and their text (with the picture notes) is at most
90,000 tokens, all of it goes to the answer model as one block, cached for an hour and shared by every conversation on
those books. No page router. Root's two core books are 79,000. `INDEX_WHOLE_TOKENS` on the server sets the limit; 0 goes
back to routed pages.

- **Follow-ups** carry a one-sentence reminder next to the question: keep who is acting and what they are doing.
- **Not covered, whole books:** asked again with the 6 likeliest pages as PDF, for their pictures.
- **Not covered, larger sets (routed):** first up to 28 pages of text, then the PDF as before.
- **A single book** still goes as the PDF.
- **Pictures:** whole books carry the same picture notes as routed pages, so books that rely on figures lose nothing
  against today; a book with little text and no notes would be badly served either way.
- **Haiku first, Sonnet taking over: no.** It is wrong more often on follow-ups, nothing flags those answers, and it is
  slower. The code stays for the evals (`ClaudeConfig.escalation`), off.

**Why:** step 1 in 2.7 s instead of 3.8 s, no missed page, no $0.58 / 17-second whole-PDF retry, similar accuracy
(69 right + 4 partial of 73 turns, against 71 + 1 partial + 1 wrong). Long evenings cost about half of 2026-12-05's $1.44;
short ones without a missed page cost about $0.25 more, since the first question writes the books to the cache.
[Results](../../evals/results/2026-12-06-followups/README.md).

**Replaces:** the router for small sets in [2026-11-30-rulebook-index](2026-11-30-rulebook-index.md), and the not-covered
retry in [2026-12-05-append-only-excerpts](2026-12-05-append-only-excerpts.md).
