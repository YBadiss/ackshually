# Remove Find Online; import from the web instead (Search the Web, Paste a Link)

**Superseded in part by:** [2026-12-28 Add a Game](2026-12-28-search-for-a-game.md) (Search the Web and Paste a Link are gone; the server searches).

**Decision:** Find Online (S15, #57) is removed: the server's `/v1/rulebooks/search`, `/fetch` and `/import` routes
and `Server/src/find/`, Core's `RulebookFinder`, the app's Find Online sheet and its dependency, the nginx location,
and the eval runner and set (`evals/find-online`, `questions/find-online.json`; past results stay in
`evals/results/`). The shrink step stays for uploads.

＋ (My Games' toolbar, a game page's Add tile) now offers **Search the Web**, **Paste a Link**, Choose Files and
Scan Pages:

- **Search the Web** asks which game (on a game page, with its name filled in) and opens the in-app browser
  (`SFSafariViewController`) on a Google search for "<game> rules pdf" ("<jeu> règles pdf" in French, `hl=` the
  app's language). The user opens the PDF and taps **Share → Add to My Games** (an action the app adds to Safari's
  share sheet). Safari closes and the PDF downloads. Sharing the PDF to the app the usual way still works.
- **Paste a Link** takes any text with a link in it (the first http(s) address; http is upgraded to https).
- Both **download on the device** (`PDFDownloading`, `URLSession`): the response must start as a PDF (`%PDF-` in
  the first 1 KB) and stay under 150 MB (the upload cap; it stops early when the site announces more). A
  "Downloading from ledergames.com…" bar with Cancel sits at the bottom of the screen. The file then goes into the
  usual review (S14), where the suggestion names the game and each book's role from the PDF's title and first pages,
  as for picked files. Errors ("That link isn't a PDF…", "The PDF is too big…", "The site answered 403…",
  "Couldn't reach the site…") are in English and French.
- The empty My Games offers **Search the Web** under Add a Rulebook, with the hint "No PDF yet? Search the web,
  open the PDF, then tap Share → Add to My Games."

**Older builds** still have Find Online. Its routes now fall through to nginx's `location / { return 404; }` (the
Node server answers 404 `not_found_error` too). The old app turns a non-200 search into `ClaudeAPIError(404)` and
S15 shows "The search failed. Try again." It neither hangs nor crashes, so no stub route is kept.

**Why:** Find Online was one Claude request per search with web search + fetch: $0.16 a search on Sonnet in the eval,
$0.32–0.94 on Opus in production, more than answering questions. There is no licensed catalog of rulebook PDFs to
replace the LLM ([rulebook sources report](../rulebook-sources-report.md) §3, option b). The user does the judging in
a real browser, so the app has no per-search cost, no paid server route and no legal exposure. Downloading on the
device (not on the server) keeps the server from fetching URLs users type (no SSRF surface) and costs nothing there.
The owner can still move it to the server later if a reason appears.

**Replaces:** [2026-11-29 Find Online](2026-11-29-find-online.md),
[2026-11-29 Find Online in steps](2026-11-29-find-online-steps.md),
[2026-12-01 Find Online: any site](2026-12-01-find-online-any-site.md), and the Find Online parts of
[2026-12-02 API spend](2026-12-02-api-spend.md) (Opus for the search in production) and
[2026-12-01 languages](2026-12-01-game-language-per-book.md) (the search's language).
