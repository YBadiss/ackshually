# Find Online: the server searches and downloads; the app reviews

**Superseded by:** [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md) (Find Online was removed; ＋ → Search the Web / Paste a Link).

*Amended by [2026-11-29 Find Online in steps](2026-11-29-find-online-steps.md): Download, processing, one confirm, instead of Add N then S14.*
*Amended by [2026-12-01 Find Online: any site](2026-12-01-find-online-any-site.md): any site that hosts the PDF may be listed, "official" only decides the tick; localised editions searched in their language.*

**Decision:** ＋ → **Find Online** (and **Find Rulebooks** on a game page, its name pre-filled) opens S15: a field with
dictation, then rows streaming in from `POST /v1/rulebooks/search`. One Claude request is built by the server (Sonnet
5.5, effort medium, web search ×6 and web fetch ×4; rehosts blocked). Each row is checked there before it's sent:
official sites only, never a rehost or file locker, a download only from a host the search actually saw,
BoardGameGeek as a link only. Rows are ticked when official and current; older versions are flagged and unticked.
**Add N** asks the server to download each ticked row (`POST /v1/rulebooks/fetch`, one request per row, never for
every result). The server does it behind an SSRF guard, checks the PDF (magic bytes, size, game/title on the first
pages), keeps it by sha256 like an upload and returns the bytes. Then S14 opens with the books grouped under their
game and roles (note: "Downloaded from the publishers' sites"), and Add confirms. A site that refuses app downloads
(a bot check) shows "Open it in Safari" on its row. The search counts against the daily spend.

**Why:** #57. The owner's decisions (2026-11-29): the search runs on the server with its own route, so the
`/v1/messages` allowlist stays closed to tools; the server downloads, not the phone, so asking a question later finds
the book already there (no upload) and the phone talks to one host. The eval (`evals/find-online`, 10 games) scored
10/10 official current core rules, 8/8 add-ons, 2/2 old versions flagged and 10/10 rehosts refused at about $0.16
and 19 s a search. Effort low was unstable, so the default is medium.

**Replaces:** #57's first plan: the phone downloads each PDF from the source, and the generic request allowlist
admits the web-search request shape. Also S14's "planned: Find Online".
