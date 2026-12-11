# Follow-ups append their pages: the prompt-cache prefix stays put

Superseded in part by [2026-12-06-whole-books-cached](2026-12-06-whole-books-cached.md): sets of books up to 90,000
tokens go whole; the not-covered retry no longer starts with the whole PDF.

**Decision:** A conversation sent as excerpts is laid out append-only. Each turn's question comes after the pages
that turn added; a page goes with the first turn that needed it and is never sent again. A follow-up repeats the
previous request byte for byte and only appends the previous answer, then its question with its new pages. The
top-level `cache_control` (1-hour TTL) marks the end of each request, which is what the next follow-up reads; an
explicit marker stays on the first turn's pages (2 breakpoints, one TTL).

- **Router path** (`index`, several books or a long text, what Root went through): the router's picks can't be
  recomputed, so the server remembers the pages each turn added, by transcript, per book (`ConversationMemory`,
  in memory). After a restart, an eviction or a moved history window, the earlier turns are rebuilt with BM25 and
  the cited pages: one cache write, then the prefix holds again. Table talk is noted with the turn that used it.
- **BM25 path** (`pages: "auto"`): earlier turns are rebuilt from the history (deterministic). If a turn needs
  the whole book, the conversation uses the full-PDF layout (PDF first, then the history), stable from then on.
- **Not-covered retry:** the full PDF first, then the history, so its large prefix is shared by every retry on
  the book. Oversize books keep their wide-excerpt retry.
- **History window:** past 10 turns the oldest are dropped 5 at a time (6 to 10 kept), so the start of the
  conversation moves every 5 questions instead of every question (Core `AnswerRequest.keptHistory`, server
  `keptHistory`).
- **Answer language** stays in the system prompt: it is the app's, the same for a whole conversation.

Code: `Engine/src/answer/provider.ts`.

**Why:** 2026-12-05, the owner's device reached the $5/day cap after 32 Sonnet answers in one Root (French)
conversation. The page excerpt for the current question was in the first user message, before the history, so
every follow-up changed the prefix and wrote the whole prompt (9k → 65k tokens) to the 1-hour cache at 2× the
input price: 1,187,361 tokens written, 237,471 read, $0.13 per follow-up. Replayed on that day's requests, the new
layout costs about $0.04 per follow-up (1-hour TTL, a full rewrite every 5 questions past the 10th).

**TTL:** kept at 1 hour. Half that day's follow-ups came more than 5 minutes after the previous one; with the
5-minute TTL each of those rewrites the whole prompt (about $0.05 per follow-up on the same replay).

**Answer quality:** earlier turns' pages stay in the prompt next to their questions, and a follow-up's new pages
come as a second excerpt with its own note (the pages it adds, every page sent so far). Before, the model saw one
excerpt for the current question (with the pages earlier answers cited) and the history as bare text. More pages
are in view, in turn order instead of page order. A long session keeps 6 to 10 earlier turns instead of always 10.

**Replaces:** the single-excerpt layout (`requestBody(r, excerpt)`) and the 10-turn window sliding by one
(PR #120). Core's `ClaudeProvider` keeps the single-excerpt layout: only the evals use it, without history.
