# Rulebook sources: Find Online without an LLM, or no Find Online

Research report, 2026-12-05. No code changed and no Anthropic API calls made. Pages were read on 2026-12-05;
BoardGameGeek's wiki and terms pages return 403 to automated fetches, so its terms below come from search-result
extracts of those same wiki pages (and the RPGGeek/VideoGameGeek mirrors) and should be re-read in a browser.

**Why:** Find Online (S15, #57) is one Claude request per search with web search + fetch. The eval measured
$0.16/search on Sonnet ([2026-11-29 run](../evals/results/2026-11-29-find-online-sonnet-medium/README.md)); in
production (Opus) it runs $0.32–0.94/search, more than answering questions. The owner wants either (a) a source with
**no LLM in the critical path**, or (b) to drop Find Online.

## TL;DR

- There is **no clean, licensed, API-shaped catalog of official rulebook PDFs**. BGG has the games but not the files
  (files need a login, robots.txt disallows `/file/download`, the API is non-commercial by default and has no files
  endpoint). 1jour-1jeu has the files (~4,750 rules, FR + EN, every eval game) but no API, no licence, and its PDFs
  are unattributed copies, i.e. a rehost by our own rules.
- Publishers host the official PDFs themselves, on stable-ish but non-predictable URLs (dates, upload months,
  `?v=` stamps). That is what the LLM is doing today: finding *which page* of *which publisher*.
- So an LLM-free Find Online is, in practice, **a curated catalog we maintain** (game → publisher page → PDF URLs),
  built offline (an LLM may help once), checked by a nightly link job, with a cheap search API as an optional
  fallback. Cost per search ≈ $0 (catalog hit) to ~$0.01 (fallback).
- **Recommendation:** drop the live LLM search now (option b, plus a smoother import), and if the owner still wants
  in-app discovery, ship the curated catalog (Design A) for the top ~150–300 games later. Details at the end.

## 1. Sources

Coverage is checked against the Find Online eval set (`evals/questions/find-online.json`: Root + Riverfolk +
Underworld, Azul, Power Grid Recharged, Dune: Imperium + Rise of Ix, Catan, Brass: Birmingham, Ticket to Ride +
USA 1910, Wingspan, Kingdom Death: Monster).

### 1.1 Publishers' own pages (the official source)

| Publisher / game | Page | PDF host and URL shape | Languages | Notes |
|---|---|---|---|---|
| Leder Games (Root) | `ledergames.com/pages/resources` | `cdn.shopify.com/s/files/1/0106/0162/7706/files/Root_Base_Law_Oct_2025.pdf?v=<unix ts>` | EN | Readable names with dates; `?v=` changes on re-upload; old versions stay listed. Interactive rules at `rules.ledergames.com` |
| Dire Wolf (Dune: Imperium) | `direwolfdigital.com/dune-imperium/resources/` | `d19y2ttatozxjp.cloudfront.net/pdfs/<NAME>_<yy-m-d>.pdf`, plus an HTML wrapper per doc | EN, FR, DE, IT, ES, JP, PL, KR, … (prefix `FR_`, `DE_`…) | Best-structured page found: every expansion, FAQ, many languages |
| Catan GmbH | `catan.com/understand-catan/game-rules` | `catan.com/sites/default/files/YYYY-MM/CN3081 ….pdf` | EN (DE on catan.de) | Path carries the upload month, so a new edition = new URL; archive section for old rules |
| Days of Wonder / Asmodee (Ticket to Ride) | `daysofwonder.com/game/ticket-to-ride/` → "The Rules" | `cdn.svc.asmodee.net/production-daysofwonder/uploads/YYYY/MM/7201N_TICKET2RIDEV2_RULES_EN_20250425_WEB.pdf` | EN, FR, DE, ES, IT, PT-BR, CS, SK, PL, RO | Catalogue code + date in name; upload folder changes on re-upload; old rules as a zip |
| Next Move / Plan B (Azul) | per-brand site | `cdn.svc.asmodee.net/production-nextmove/…/EN_5211-Azul_Rules_24-04-02_compressed.pdf` | EN (+ others) | Same Asmodee CDN, different `production-<brand>` bucket |
| Asmodee FR (`asmodee.fr`) | product pages | — | FR | Azul's product page has **no rules link**, only "1 Règle de jeu" in contents. `asmodee.com` → corporate; `asmodee.net` → login. **No Asmodee-wide rules hub** (`rules.asmodee.com` doesn't resolve) |
| Fantasy Flight | `fantasyflightgames.com/en/more/product-document-archive/` | `images-cdn.fantasyflightgames.com/filer_public/<hex>/<hex>/<uuid>/…pdf` or `/ffg_content/<game>/…` | Mostly EN | One big archive page: good for scraping, hashed URLs change on replace |
| Rio Grande (Power Grid Recharged) | `riograndegames.com/…` | `riograndegames.com/wp-content/uploads/2018/12/Power-Grid-Recharged-Rules.pdf` | EN | Cloudflare bot check: server downloads fail (eval: 12/13), the link must open in Safari |
| Roxley (Brass) | `roxley.com/brass-birmingham-rulebook` | Shopify CDN | EN | Living rulebook page |
| Stonemaier (Wingspan) | `stonemaiergames.com/games/wingspan/rules/` | a Dropbox folder | many | No direct PDF: link only |
| Kingdom Death | — | — | — | Paid hardcover; no free PDF exists |
| Iello, Lucky Duck (FR) | game pages | — | FR | Spot checks found no rules PDF on product pages (Iello lists "1 livret de règles" as text). Funforge returned 402 |

**Feeds / predictable URLs:** none. No publisher checked has a feed, a sitemap of rulebooks, or an API. URLs are
stable *until a re-upload*, and every host above encodes something we can't predict (upload month, date, `?v=`,
UUID). `cdn.svc.asmodee.net` is a shared CDN for many Asmodee studios (`production-<brand>/uploads/YYYY/MM/…`): a
good *allowlist* signal ("this host is official"), not a catalog — there is no index to list it. French Asmodee
editions in particular are often not online as PDFs at all.

**Terms:** publishers put these PDFs up for players to download for free; none of the pages read says anything
against linking. Linking is clearly fine; a server fetching the file once for a user who asked for it (what
`/v1/rulebooks/fetch` does) is the same act as the user downloading it, and the file isn't redistributed (kept in
memory, per-user). Bulk-mirroring them into our own store would be redistribution and needs permission.

### 1.2 1jour-1jeu (`1jour-1jeu.com`, PDFs on `cdn.1j1ju.com`)

- **Coverage:** "4 779 résultats" (FR index) / "4,727 results" (EN index). Every eval game except KDM is present in
  FR and EN: Root (Livret de Référence + Livret d'apprentissage), Azul (+ Summer Pavilion, Queen's Garden…), Dune:
  Imperium (+ Rise of Ix, Immortality), Catan (+ Seafarers, C&K…), Brass: Birmingham, Les Aventuriers du Rail /
  Ticket to Ride, Wingspan (+ Automa, expansions). Power Grid: expansions and "Haute Tension"/Mégawatts titles, no
  "Recharged" seen on page 1. Even Wingspan, which has no official direct PDF, is there — a sign the files are
  copies, not publisher links.
- **Access:** no API. Search URL `/regles/recherche?q=<term>&page=N` (EN `/rules/search`), listing entries link
  straight to `cdn.1j1ju.com/medias/<xx>/<yy>/<nn>-<slug>.pdf` (hex dirs, not predictable). A sitemap exists
  (`sitemap.xml` → game pages `/{category}/{year}-{slug}`, no rule URLs) and an RSS feed of new games (no PDFs).
  `robots.txt` allows everything, on `www` and on `cdn`.
- **Terms:** the CGU (`/conditions-generales-utilisation`) says nothing about rules, PDFs, scraping or linking; the
  "Apache2" notice is for the site's code. **Rulebooks are not attributed to publishers anywhere.** Version and
  edition aren't stated either (a 456 KB FR Ticket to Ride is likely an old edition).
- **Verdict:** best coverage of anything found, especially in French, but it is a **rehost** by our own S15 rule
  ("never rehosts… fan uploads"): copies of copyrighted rulebooks, no licence, no provenance, no version. Linking out
  to it (open in Safari) is low-risk; downloading through our server makes us a distributor of copies we can't vouch
  for. If the owner wants it, the honest options are: ask 1jour-1jeu for permission/partnership, or use it only as a
  link-out of last resort labelled "Unofficial copy".

### 1.3 BoardGameGeek

- **XML API2** (`/xmlapi2/search?query=…&type=boardgame`, `/xmlapi2/thing?id=…`): game search, alternate names
  (incl. other languages), publishers, expansions (`boardgameexpansion` links) — exactly what we'd want for
  *game lookup and disambiguation*. **No files endpoint**: the "Files" section isn't in the API.
- **Since fall 2025 every client must register** an application at `boardgamegeek.com/applications` and send a token
  (third-party client READMEs and a Dec 2025 Tellico thread; BGG's own guide "Using the XML API" covers registration).
- **Terms (XML API Terms of Use):** licence "solely for strictly non-commercial purposes"; commercial use (taking
  payments of any kind, ads) needs a commercial licence, granted case by case, refused if the app competes with BGG's
  interests, possibly free up to a user cap then a monthly fee. Must credit BoardGameGeek by name, must not modify
  the data. **Using the API or any site data to train an AI/LLM is prohibited** (not what we'd do, but note it — and
  `robots.txt` blocks ClaudeBot/anthropic-ai, so the current LLM web search shouldn't be reading BGG either).
- **Files:** downloads need a login, `robots.txt` disallows `/file/download` (crawl-delay 5). Files are user uploads
  (official PDFs, translations, fan aids mixed). **Not usable as a download source**, only as a link (what S15 does).
- **Also:** BGG publishes a CSV of all ranked games (id, name, rank, rating), handy for an offline "top N games" list
  to seed a catalog, under the same terms.

### 1.4 Others

| Source | What it is | Usable? |
|---|---|---|
| UltraBoardGames | Its own HTML rule summaries (`/<slug>/game-rules.php`), EN (+NL); "All rights reserved" | No: not the rulebook, no PDFs |
| Dized (`rules.dized.com`) | Publisher-approved interactive rules, many titles, active in 2025, in-app paid content | Not PDFs; possible partnership, no public API |
| Rulebook.io | Community-curated rules viewer; code and rulebooks editable on GitHub | Small; provenance per entry varies; a model for a community-editable map |
| Gamefound / Kickstarter / BackerKit | Campaign pages embed draft rulebooks (often images or pre-final PDFs); final PDFs go to backers by email | No: drafts, unstable, often behind accounts |
| Publisher press kits | Press/media kits (e.g. Leder's Google Drive kits) | Images and sell sheets, rarely rules |
| Manuals.plus, notice-facile, Scribd, … | Rehosts | No (already in `blockedHosts`) |
| boardgamefyi.com | New game DB with an OpenAPI client | Unverified whether it has rules; not a PDF source |

## 2. LLM-free designs

All three keep today's download path unchanged (`/v1/rulebooks/fetch`: SSRF guard, `%PDF-`, size cap, title match,
shrink) and today's app sheet (rows → tick → Add N → S14). Only `/v1/rulebooks/search` changes.

### Design A — Curated catalog (recommended if Find Online stays)

1. Game lookup: a local table of games (seeded from BGG's top-N CSV or by hand, with FR/EN alternate names and
   expansions). Fuzzy-match the query (and named expansions) against it on the server. No BGG call per search (BGG
   at runtime needs the commercial licence once the app charges).
2. A JSON/SQLite catalog in the repo: `game → [{title, role (core/add-on), url, sourcePage, publisher, language,
   version, isCurrent}]`, plus "no official PDF" entries (Wingspan → Stonemaier page, KDM → none) and the official
   publisher page for each.
3. Built **offline**: a script fetches each publisher resources page and lists its PDF links; an LLM may help
   classify them once (role/version/language), a person reviews the diff. One-off cost: ~300 games × ~$0.16 ≈ $50,
   or zero by hand (Dire Wolf, Leder, FFG, Catan, Days of Wonder pages are easy to scrape).
4. A nightly/weekly link check job (HEAD or 1 KB range GET: status, `%PDF-`, size) flags dead URLs; re-scrape that
   publisher page. Unmatched queries are logged (query text only) to decide what to add next.
5. Miss → "Not in our catalog yet. Add the PDF yourself" + an "Search the web" button that opens Safari with
   `"<game> rules pdf"`.

- **Cost per search:** ~$0 (a lookup). Downloads unchanged.
- **Coverage:** only what's curated. The top 200–300 BGG games cover most real use; long tail and FR editions miss.
  Eval set: 10/10 coverable (incl. the right "no official PDF" answers).
- **Maintenance:** the real cost. Publishers re-upload (Shopify `?v=`, Asmodee `YYYY/MM`, Catan `YYYY-MM`), so the
  link check will flag a few URLs a month; each fix is a page re-scrape. A community-editable variant (catalog as a
  public GitHub file, PRs reviewed) shares the load but adds moderation.
- **Legal risk:** lowest. Official publisher URLs only, fetched for one user at a time, never redistributed. BGG data
  in the catalog: only names/ids under its terms (credit BGG; commercial licence if monetised) — or avoid BGG and use
  our own game list.

### Design B — Plain search API + deterministic filters

1. Query a web search API: `"<game>" rules pdf`, optionally restricted with `site:` to the publisher domain when the
   game is in a small publisher map, plus one query per named expansion → 2–4 queries.
2. Keep results that are on an **allowlist of official hosts** (publisher domains + their CDNs: `cdn.svc.asmodee.net`,
   `cdn.shopify.com/s/files/1/0106/0162/7706` for Leder, `d19y2ttatozxjp.cloudfront.net`, …), end in `.pdf` or answer
   a range GET with `%PDF-`, and whose title/URL/first pages match the game (today's `matchesBook`).
3. Role (core/add-on), language and current/old version from filename heuristics (`EN_`, `FR_`, dates, "rulebook" vs
   "learn to play", expansion names).

| Provider (late 2026) | $/1000 queries | Notes |
|---|---|---|
| Brave Search API | $5 (+$5/month credit) | Own index; storing results needs a custom plan |
| Serper (Google results) | $1 → $0.30 at volume | 2,500 free; resells Google SERPs (ToS grey) |
| Exa | $4–7 | Neural search; domain filters per API docs |
| Tavily | ~$8 (credit-based) | 1,000 credits/month free |
| SerpApi | $10–25 | 250/month free |
| Kagi | $12 | Invoiced |
| Google Custom Search JSON | — | Closed to new customers; ends Jan 2027 |
| Bing Web Search | — | Retired 2025-08-11 |

- **Cost per search:** 2–4 queries × $0.001–0.005 ≈ **$0.002–0.02**, plus a few range GETs.
- **Coverage:** whatever the index surfaces on allowlisted hosts. Without the allowlist we'd let rehosts through; with
  it, coverage = the allowlist. Labels are worse than today (old vs current, core vs add-on are guesses), and
  "Azul" will match Azul Mini etc. — the eval's failure cases come back unless the allowlist has per-game rules,
  which is Design A again.
- **Maintenance:** the allowlist + heuristics; a search-provider dependency (two of the big ones closed in 18 months).
- **Legal risk:** low for links/downloads on official hosts; the search provider's ToS on displaying results applies.

### Design C — Catalog first, search fallback, misses feed the catalog

Design A, and on a miss run Design B's filtered search (allowlisted hosts only), showing results as "Found on
<site>, not checked by us". Misses are logged and added to the catalog offline (an LLM may classify, a person
approves). **~$0 per hit, ~$0.01 per miss**, best coverage of the three, highest build effort (both systems).

### Comparison

| | Cost / search | Coverage (eval set) | Long tail / FR | Maintenance | Legal risk |
|---|---|---|---|---|---|
| Today (LLM, Opus) | $0.32–0.94 | 10/10 | good | prompt tuning | low |
| A Curated catalog | ~$0 | 10/10 if curated | poor | link checks + adding games | lowest |
| B Search API + filters | $0.002–0.02 | ~7–9/10, weaker labels | allowlist-bound | allowlist + heuristics | low |
| C A + B | ~$0–0.01 | 10/10 | medium | both | low |
| 1jour-1jeu as source | ~$0 | 9/10 | **excellent FR/EN** | scraper | **high** (unattributed copies) |

## 3. Option (b): remove Find Online

**What goes** (all from #57/#98/#99):

- Server: `Server/src/find/` (4 files, ~740 lines), the two routes and their limiter/daily-cap branches in
  `server.ts`, `SEARCH_*`/`FETCH_MAX_MB` config, `Server/test/find.test.ts` (357 lines), the Find Online section of
  `Server/README.md`. Keep upload-side shrink (it also serves uploads).
- Core: `Providers/RulebookFinder.swift` (215 lines).
- App: `Features/FindOnline/` (7 files), `Model/FindOnlineModel.swift` + `FindOnlineContent.swift`,
  `Services/Dependencies/RulebookFinding.swift`, the dependency in `AppDependencies`/`InMemoryDependencies`,
  fixtures, `FindOnlineModelTests`, `FindOnlineLayoutTests`, the "Find Online"/"Find Rulebooks" menu items in
  `AddRulebooksMenuItems` and their call sites (Library toolbar, game page Add tile).
- Docs: `docs/spec/screens/s15.html`, `docs/design/screens/s15.js`, mentions in `index.html`, `screens.html`,
  `architecture.html`, `milestones.html`, `open-items.html`, `s14.html`; evals `evals/find-online/` and
  `questions/find-online.json` (keep the results folder as history); a decision file superseding
  `2026-11-29-find-online.md`; the architecture board's Find Online boxes.
- About **2,000 lines** out, one less paid route, no web-search spend.

**What the plain import flow could become** (the share-to-app path already exists, `2026-11-28-share-pdfs-to-app.md`):

1. **"Find the rulebook" link-out instead of search:** ＋ → "Find on the Web" opens an in-app Safari
   (`SFSafariViewController`) on a search for `"<game> rules pdf"` (or the game's known publisher page when we
   have one). The user taps the PDF; Safari's share sheet → Ackshually already works. Zero server cost, the user does
   the judging, no legal exposure. A one-screen tip ("Tap the PDF, then Share → Ackshually") the first time.
2. **Paste a link:** a field (and clipboard detection on ＋) that accepts a PDF URL and downloads it through the
   existing guarded `/v1/rulebooks/fetch` — or on-device with `URLSession` — then into S14. Covers "a friend sent me
   the link". Keep `download.ts`'s checks if it stays server-side.
3. **Files and Downloads:** the document picker opens on the Downloads folder / recent PDFs; multi-select.
4. **Drag and drop** on iPad (PDFs onto My Games or a game page).
5. **Name and group automatically:** S14 already sorts books; prefill the game from the PDF's title/first page
   (Core text extraction, no LLM) so the import is one tap.
6. Optional curated "official rules page" links for top games (a tiny static map, no PDFs) shown on a game page:
   "Rules on ledergames.com ↗" — Design A without the download, ~0 maintenance risk beyond a dead link.

## Recommendation

1. **Stop the live LLM spend now, server-side only.** There is no kill switch today (the app disables Find Online
   only when no server is configured), so either set `SEARCH_MODEL=claude-sonnet-5-5` on the droplet (the eval's
   $0.16/search, same 10/10) as a stopgap, or add a small `FIND_ONLINE=off` flag that makes the search route answer
   with the existing "No official rulebooks found… add the PDF yourself" result. Neither needs an app release.
2. **Ship option (b)'s smoother import** (items 1, 2, 5 above): an in-app browser + share, paste a link, and auto-
   grouping get most of Find Online's value for zero per-search cost.
3. **If in-app discovery is still wanted**, build Design A (curated catalog for ~150–300 top games, offline-built,
   nightly link check) behind the same S15 UI and `/v1/rulebooks/search` contract — then decide on remove vs keep
   with real usage numbers. Skip Design B on its own: it trades the LLM's judgment for heuristics and brings back
   the eval's failure cases. Don't use 1jour-1jeu or BGG files as download sources.

## Open questions for the owner

1. Is Find Online's value *discovery* ("I don't know where the PDF is") or *convenience* ("one tap instead of
   Safari + share")? The first favours a catalog, the second the smoother import.
2. Is a Find Online that only covers a curated list of games (and says so) acceptable?
3. French editions matter? Official FR PDFs are rare online (Asmodee FR, Iello don't post them); only 1jour-1jeu has
   them. Would you approach 1jour-1jeu for permission, or accept link-out only, labelled "unofficial"?
4. Will the app charge or show ads? Then any runtime BGG API use needs a commercial licence; plan to keep BGG out of
   the runtime path.
5. Who maintains a catalog: you, an offline job with review, or the community (public file, PRs)?
6. Should "paste a link" download on the server (existing guard, shrink, shared cache) or on-device (no server cost,
   no SSRF surface)?
7. Keep the S15 eval set as the acceptance test for whichever design replaces the LLM?

## Sources

- Repo: `Server/README.md` › Find Online, `Server/src/find/`, `docs/spec/screens/s15.html`,
  `evals/results/2026-11-29-find-online-sonnet-medium/`, `evals/questions/find-online.json`.
- Publishers: [Leder resources](https://ledergames.com/pages/resources),
  [Dire Wolf Dune: Imperium resources](https://www.direwolfdigital.com/dune-imperium/resources/),
  [Catan game rules](https://www.catan.com/understand-catan/game-rules),
  [Days of Wonder Ticket to Ride](https://www.daysofwonder.com/game/ticket-to-ride/),
  [FFG product archive](https://www.fantasyflightgames.com/en/more/product-document-archive/),
  [Asmodee FR Azul](https://www.asmodee.fr/product/azul/), [Iello](https://www.iello.fr/).
- 1jour-1jeu: [règles](https://www.1jour-1jeu.com/regles), [rules](https://en.1jour-1jeu.com/rules),
  [CGU](https://www.1jour-1jeu.com/conditions-generales-utilisation), robots.txt and sitemap.
- BGG: [XML API](https://boardgamegeek.com/wiki/page/BGG_XML_API),
  [XML API Terms of Use](https://rpggeek.com/wiki/page/XML_API_Terms_of_Use),
  [Commercial Use](https://rpggeek.com/wiki/page/BGG_XML_API_Commercial_Use),
  [robots.txt](https://boardgamegeek.com/robots.txt),
  [bgg-ts-client README (token since fall 2025)](https://cdn.jsdelivr.net/npm/bgg-ts-client@0.3.0/README.md),
  [Tellico thread, Dec 2025](https://mail.kde.org/pipermail/tellico-users/2025-December/002088.html).
- Others: [UltraBoardGames](https://www.ultraboardgames.com/), [Dized rules](https://rules.dized.com/),
  [Rulebook.io](https://www.producthunt.com/products/rulebook-io/reviews).
- Search APIs: [Brave](https://brave.com/search/api/), [Serper](https://serper.dev/),
  [Google Custom Search](https://developers.google.com/custom-search/v1/overview),
  [Bing retirement](https://learn.microsoft.com/en-us/bing/search-apis/), [Tavily](https://tavily.com/pricing),
  [Exa](https://exa.ai/pricing), [SerpApi](https://serpapi.com/pricing), [Kagi](https://help.kagi.com/kagi/api/search.html).
