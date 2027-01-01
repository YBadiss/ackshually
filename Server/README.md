# Server

Keeps the Anthropic API key off the phone. Answers go through the engine (`/v1/answer`, below). Besides those, a
client can send the same streamed `POST /v1/messages` it would send to Anthropic, with
`Authorization: Bearer <session token>` instead of the key (see [How a client authenticates](#how-a-client-authenticates)).
The server:

1. checks the session token (only sha256 hashes are stored) and a per-subject rate limit and daily spend cap,
2. checks the body against an allowlist of two shapes ([`src/validate.ts`](src/validate.ts)), so a
   leaked token isn't a general-purpose Claude relay:
   - **answers** (the shape of Core's former Swift `ClaudeProvider`, removed 2026-12-11; no current client sends it): `ALLOWED_MODELS`, `max_tokens` ≤ `MAX_TOKENS`, `stream: true`, text and PDF
     blocks only, no tools;
   - **rulebook sorting** (`RulebookSorter`, spec S14): `SORT_MODELS` (Haiku), `max_tokens` ≤ `SORT_MAX_TOKENS`
     (4096), `stream: true`, one user message of text (no document), `thinking` disabled, no tools. It sends file
     names, PDF titles and the first pages' text to suggest which game each picked PDF belongs to,
3. forwards it with the real key and pins `anthropic-version`,
4. pipes the SSE stream back byte for byte, reading usage from `message_start` / `message_delta` on the way, and
   logs one row per request (tokens, cost, duration; never prompts or answers) to SQLite.

Errors come back in Anthropic's error shape, so the app shows them the same way.

## How a client authenticates

Every API route (`/v1/answer`, `/v1/rulebooks…`, `/v1/messages`, and any route added later) checks
one thing: `Authorization: Bearer <session token>`, a short-lived token this server issued. One middleware
(`authorize` in [`src/server.ts`](src/server.ts)) looks it up and hands the route its **subject**; routes never see
how the token was obtained. Per-minute limits, the per-client daily cap and logs key off the subject.

A session ([`src/sessions.ts`](src/sessions.ts)) has a subject, a platform and an expiry (`SESSION_TTL_MINUTES`,
default 60). The token is opaque: 256 random bits (`acks_…`), stored as a sha256 hash with the subject, platform and
expiry, so revoking a subject ends its sessions at once. Not a JWT: there's one server, so nothing needs to verify a
token without asking the store, and a self-verifying token couldn't be revoked before it expires.

| Subject | Proof | Exchange endpoint |
|---|---|---|
| `device:<12 hex>` | App Attest: Apple vouches that the request comes from our app (team `V6C8VFG8GJ`, bundle `app.ackshually.viewer`) on a real device | `POST /v1/auth/challenge`, then `POST /v1/auth/apple` |
| `dev:<name>` | a developer token from `DEV_TOKENS` (the simulator, local tools; off when empty) | `POST /v1/auth/dev` |
| `user:<uuid>` | a code sent to an invited email (below; off without `DATABASE_URL`) | `POST /v1/auth/email`, then `/v1/auth/email/verify`; afterwards `/v1/auth/refresh` |
| `android:…` | later, if there's an Android app: Play Integrity | `/v1/auth/play` (not built) |

A client:

1. gets a session from the exchange for the proof it has (below), and keeps it;
2. sends it on every API call;
3. on a `401` (an expired session says `App token expired`, with `www-authenticate: Bearer error="invalid_token"`),
   exchanges its proof again and retries the call once.

Each exchange answers `{token, expiresAt, expiresIn, subject, developer}`; errors come in Anthropic's shape like every
route. `GET /v1/me` (with the session token) answers `{subject, developer, expiresAt}` for the session.

**Developers:** `developer` is `true` for an admin, or when the subject is listed in `DEVELOPER_SUBJECTS` (comma-separated: exact
subjects such as `device:28321e727978`, or a prefix ending in `*` such as `dev:*`; empty by default, so nobody). The
server decides it so every frontend agrees on who is a developer without carrying a list; the iPhone app shows its
Settings' developer sections (route status, Demo Answers, Developer, Answer Engine) only to developers and in Debug
builds. It grants nothing on the server: caps, limits and routes are the same.
Exchanges are limited per IP address (`AUTH_REQUESTS_PER_MINUTE`, plus nginx's `ackshually_auth` zone).

**App Attest** ([`src/attest.ts`](src/attest.ts), [`src/auth-routes.ts`](src/auth-routes.ts)):

- `POST /v1/auth/challenge` → `{challenge}`: one-time, valid 5 minutes, kept in memory (a restart only means asking
  again). The app's `clientDataHash` is SHA256 of the challenge string's UTF-8 bytes.
- First time: `POST /v1/auth/apple {platform, keyID, challenge, attestation}` (base64, from
  `DCAppAttestService.attestKey`). The server checks Apple's documented steps: the `x5c` chain to the
  [App Attest root CA](https://www.apple.com/certificateauthority/Apple_App_Attestation_Root_CA.pem) (embedded), the
  nonce extension, key ID = SHA256 of the public key, the RP ID hash = SHA256 of `APP_ATTEST_APP_ID`, counter 0, and
  `aaguid` (`appattestdevelop` for the development entitlement, `appattest` for production; both accepted by
  default, `APP_ATTEST_ENVIRONMENTS`). The key is stored as a device. `MAX_NEW_DEVICES_PER_DAY` caps attestations
  (everyone together).
- Afterwards: `POST /v1/auth/apple {platform, keyID, challenge, assertion}` (from `generateAssertion`): the signature
  with the stored key, the RP ID hash, and a counter higher than the last one. A revoked device gets `403`; an
  unknown key `401` (attest a new key).
- Implemented with `node:crypto` and a small CBOR/DER reader ([`src/cbor.ts`](src/cbor.ts),
  [`src/der.ts`](src/der.ts)), no dependency (the deploy copies `src/` only). The receipt isn't checked (Apple's
  fraud metric is optional). Tests use a stand-in chain laid out like Apple's
  ([`test/fixtures/make-app-attest-fixture.ts`](test/fixtures/make-app-attest-fixture.ts) regenerates it).

App Attest proves the app, not the person: someone with a real device can make new keys (a reinstall is a new
device). Each key is its own subject with its own caps, the daily cap on new devices bounds how many, and the total
daily cap bounds the spend.

**Developer tokens:** `POST /v1/auth/dev {platform?, token}`. The simulator can't attest, so Debug builds can carry a
developer token (`Secrets.xcconfig`, or Settings → Developer in Debug builds), and so can local tools (bench). No
shipped build carries one. Gated three ways, so a leaked one can't serve users:
- off unless `DEV_TOKENS` lists it (empty by default: production can run with the dev exchange off);
- each `dev:<name>` subject has its own small daily cap, `DAILY_LIMIT_USD_PER_DEV` (default $1, vs $5 per device),
  plus the per-minute limit and the total daily cap;
- removing a name from `DEV_TOKENS` ends its sessions at the next start (or `npm run devices -- revoke dev:<name>`).

UI tests and CI never reach this server: they run against a local stub.

**Platforms:** `platform` (`ios`, `android`, `web`, `dev`) is what the client says it is, logged with the
session; nothing depends on it. The frontends are the iPhone app (App Attest; developer tokens in DEBUG builds and the
simulator, which can't attest) and, later, a web app, which will sign people in with an email code (a `user:…`
session). There's no Mac app.

A token sent directly on an API route is refused (`401`): only session tokens work. (Until #7, builds carried a
long-lived app token and sent it directly; `APP_TOKENS` is no longer read, and the server logs a reminder at start if
the env file still has it.)

## Accounts and the synced library

Off unless `DATABASE_URL` is set (#141, [decision](../docs/decisions/2026-12-26-accounts-and-library.md)). The iPhone
app uses them ([decision](../docs/decisions/2026-12-26-library-sync.md)). Accounts and libraries are in Postgres ([`src/postgres.ts`](src/postgres.ts), migrations in
[`src/migrations/`](src/migrations), applied at start); usage, caps, device keys and sessions stay in SQLite. When Postgres
is down these routes answer `503` (`library_unavailable`) and answers keep working.

**Accounts' books** ([`src/bookArchive.ts`](src/bookArchive.ts),
[decision](../docs/decisions/2026-12-26-pdfs-in-postgres.md)): kept for good, one copy per book whoever has it, with
`user_books` saying which account has which. The disk is a cache of them: a book it lost or let expire comes back when
it's opened. An account sees only books it uploaded itself (else 404, even if the server has the file). Removing a book
only frees the server's disk: the account still has it, and the files are erased when the last account that has it is
deleted. Saving happens before the upload's reply; if Postgres is down it's done later (at start, then hourly), and
the disk keeps the book until then (`book_archive_failed` in the log). Books only devices have aren't kept here.

**Answers save themselves**: a question to `/v1/answer` can carry `save: {id, asked, session: {id, …}, game?: {id, …}}`,
with ids the device makes and the session and game as in `/v1/library/changes` (only the id when the server has them).
The answer is saved once it's sent. If the client is gone, it still finishes and is saved. `POST /v1/answer/stop {id}`
is how a person stops one: it ends and isn't saved. The device saves its own copy too (the same `id`, so there's one),
which covers a database that was down (`answer_save_failed` in the log). Ignored for devices without an account.

**Backups** ([`src/backup.ts`](src/backup.ts)): once a day the server copies the accounts' data to its own disk,
`$DATA_FOLDER/backups` (`BACKUP_DIR`, kept `BACKUP_DAYS`, 30): every row in one `db-<time>.jsonl.gz`, read back to check
it, and the stored files that changed in `files/`. It logs `backup` or `backup_failed`; two failures in a
row (an hour apart) make an alert. This covers losing PlanetScale, which keeps its own backups for smaller accidents. To restore,
into a new and empty database:

```sh
DATABASE_URL='postgres://…' node scripts/restore.ts <data>/backups/db-….jsonl.gz
```

It refuses a database with rows in it and a damaged backup. Then give the server the new `DATABASE_URL`. An account
deleted since the backup comes back with it: delete it again.

**Where the files are**: behind [`src/fileStore.ts`](src/fileStore.ts) (`put`, `get`, `delete`, `list`), in Postgres for
now ([`src/postgresFiles.ts`](src/postgresFiles.ts)). To move to Spaces/S3: write another class, run the checks in
[`test/support/file-store.ts`](test/support/file-store.ts) on it, copy every key over, and change one line in `server.ts`.

**Signing in** ([`src/account-routes.ts`](src/account-routes.ts), [`src/accounts.ts`](src/accounts.ts)): only invited
emails, no password. Someone new joins with an invitation link
([decision](../docs/decisions/2026-12-28-invitation-links.md)): the code comes first, the account when it's typed.

| Route | |
|---|---|
| `POST /v1/auth/invite` | `{invite}` → `{}`: the token of an invitation link still works, or `invite_gone`. Looking uses nothing up |
| `POST /v1/auth/email` | `{email, language?, invite?}` → `{request}`. The answer is the same when the email has no account. With `invite`, any email gets a code, 10 a day per link. 5 an hour per email (`too_many_codes`) |
| `POST /v1/auth/email/verify` | `{request, code, platform}` → a session, plus `{refreshToken, account}`. The code can be any sent to the same address in the last 10 minutes, once per platform ([decision](../docs/decisions/2026-12-28-recent-codes.md)); a `request` signs in once, and 5 wrong tries end it (`wrong_code`). With an invite, this makes the account and uses the link up, unless the email already had one |
| `POST /v1/auth/app` | `{pass, platform}` → the same as `verify`: the app, opened from the website. `pass_gone` when it was used or is older than 5 minutes |
| `POST /v1/auth/refresh` | `{refreshToken}` → a session. The token lasts a year from its last use; `signed_out` when it's over |
| `POST /v1/auth/signout` | `{refreshToken, everywhere?}` |
| `GET /v1/app` | where to get the iPhone app (`install`), without signing in |
| `GET`, `DELETE /v1/account` | the account, and where to get the iPhone app (`install`, `APP_INSTALL_URL`); deleting erases it, its library and its claims on books |
| `POST /v1/account/app-pass` | `{pass}` for `/v1/auth/app` |
| `GET`, `POST /v1/invite-links`, `DELETE /v1/invite-links/<id>` | the caller's links (`{id, url, created, expires, joined, seats, taken, email}`) and how many are left (`INVITES_PER_PERSON`, 5; no limit for admins); one more (`made` is its id; `{seats}`, up to 50 people, for an admin); cancel one that isn't used up. `invites_closed` without `SITE_URL` |
| `GET`, `POST /v1/admin/users`, `PATCH /v1/admin/users/<id>` | list, invite `{email, name?, language?}`, change `{email?, name?, disabled?}`. A new email or `disabled` signs the person out |

`ADMIN_EMAILS` always have an account and are admins. Emails go through Resend ([`src/email.ts`](src/email.ts)); a failure is
logged (`email_failed`) without the address, and can't be shown to the person without telling who is invited.
`REVIEW_EMAIL` signs in with `REVIEW_CODE`, always the same, for Apple's reviewers.

**The privacy policy** is `GET /privacy` ([`src/privacy.ts`](src/privacy.ts)): change it with what the server keeps or who
it shares with. **Emails to our address** (`EMAIL_FROM`) are received by Resend, which calls `POST /v1/email/received`
(signed, `RESEND_WEBHOOK_SECRET`); the admins get the sender and subject ([`src/inbox.ts`](src/inbox.ts)).
([decision](../docs/decisions/2026-12-26-invites.md))

**Library** ([`src/library.ts`](src/library.ts)): `GET /v1/library/changes?since=<revision>` and
`POST /v1/library/changes`. An item sent is a patch, so only the fields that changed are replaced; the last one received
wins. `deleted` hides and can be undone. Every changed item takes the account's next revision. A page can hold a question
before its session, so a client shows the library once `more` is false. The shapes are at the top of the file and in
[`test/library.test.ts`](test/library.test.ts).

**The starter game** ([`src/starter.ts`](src/starter.ts), PDFs in `src/starter/`, made in [`assets/chess/`](../assets/chess/README.md)):
the first time an account's library is read, an account without a game gets Chess, unless `&games=<n>` says the device
has some of its own. `users.starter` is when that was decided. The shipped PDFs never change.
([decision](../docs/decisions/2026-12-28-starter-game.md))

The tests need a Postgres: `initdb` on the machine is enough (a throwaway one is started), or `TEST_DATABASE_URL`.

## Answer engine

The server also runs the answer engine ([`Engine/`](../Engine/README.md), imported from `src/engine.ts`). The app
uploads each rulebook once and then asks by reference; the answer and its highlights come back as one stream.
These routes use the same session token, per-minute limit and daily spend cap as `/v1/messages`:

| Route | |
|---|---|
| `HEAD /v1/rulebooks/<sha256>` | 200 if the server has that PDF, else 404: upload only what's missing; `x-rulebook-language` when the book's language is known |
| `PUT /v1/rulebooks` | body: the PDF (≤ `MAX_PDF_MB`, 150) → `{"id": sha256, "pages": n, "ocr", "language"}`; a big one is kept shrunk under the same id (below) |
| `PUT /v1/rulebooks/<sha256>` | the same, for a device that only has the server's copy of a book (after OCR): kept under the book's own id when the bytes are that copy or the caller has the book already, else `409` (`other_book`) |
| `POST /v1/answer` | `{books: [{id, title, role}], gameTitle, notInPlay?, question, history?, model?, pages?: "auto"}` → NDJSON, one event per line: `first_token`, `restated_question`, `verdict`, `confidence`, `branch`, `evidence` and then its `highlight`, `step`, `completed` (or `error`) |
| `GET /v1/rulebooks/<sha256>` | `{id, present, ocr: {state, pages, done, firstPages?}, language}`: OCR progress and the book's language (below) (`firstPages`: the words read on pages 1–2 as soon as they're read, for naming a scan at import); asking puts the book first in the OCR queue |
| `GET /v1/rulebooks/<sha256>/pdf` | the book as the engine reads it (after OCR: the copy with the invisible text layer); takes a `Range` |
| `GET /v1/rulebooks/<sha256>/pages`, `/pages/<n>` | for the web version: the pages' sizes in points; a JPEG of page n, 1000 px wide (0: a small one of the first), drawn by `mutool` ahead of time (when the book arrives, and at the start for older books) and kept next to the book ([`src/pagePictures.ts`](src/pagePictures.ts)) |
| `POST /v1/rulebooks/sort` | for the web version: `{books: [{id, name}], games, game?}` → `{suggestions, languages}`, which game each new book belongs to; one Haiku call, on the caller's daily limit ([`src/sort.ts`](src/sort.ts), the prompt of the app's `RulebookSorter`: change both) |
| `POST /v1/rulebooks/find` | `{game, language}` → NDJSON: `{type: "found", id, title, site, pages, language, rank}` for each PDF found on the web, as soon as it's checked, then `{type: "done"}` (below) |
| `GET /v1/rulebooks/found/<sha256>/0`, `/1`, `/pdf` | the first page of one the caller's last search found (JPEG, small or big), or the file; 404 `search_again` once it's gone |
| `POST /v1/rulebooks/found/<sha256>` | adds it, as if the caller had sent it with `PUT`: the same reply |
| `POST /v1/rulebooks/highlights` | `{books, quotes: [{page, quote}]}` → `{outcomes}`: where the quotes of an answer given before are, as in its own `highlight` events |
| `DELETE /v1/rulebooks/<sha256>` | the user removed the book: gives up the caller's claim on it (below); the book goes (memory, disk, OCR still running) with the last claim. Always 204 |

**Books on disk** ([`src/bookDisk.ts`](src/bookDisk.ts)): besides the in-memory store (`RULEBOOK_CACHE_MB`,
`RULEBOOK_TTL_MINUTES`), every book is kept in `RULEBOOK_DIR` (default `$DATA_FOLDER/rulebooks`; off without a data
folder) until it has gone `RULEBOOK_DISK_DAYS` (90) unused (accounts' books are also kept for good, above): its PDF (shrunk, OCR'd), its OCR outcome and its rule
index. A book that left memory, or a restart, costs a disk read, not an upload from the phone.

**Who has each book** ([`src/bookClaims.ts`](src/bookClaims.ts), #132,
[decision](../docs/decisions/2026-12-26-book-claims.md)): there is one copy per PDF, shared by everyone who has that PDF.
The `book_claims` table records each subject that uploads a book, checks for it, or asks about it. `DELETE` gives up the
caller's claim only; the files go when nobody has one left, or when the book expires (its claims go too). Leaving memory
(`RULEBOOK_TTL_MINUTES`) changes no claim. After a `DELETE`, the same subject's status polls (`GET`) don't bring its claim
back; a `HEAD`, an upload or a question does. A book on disk with no recorded owner (kept from before claims) gets an
`unknown` one, so no `DELETE` removes it: it only expires.

**Rule index** ([docs/index-report.md](../docs/index-report.md), `Engine/src/index/`; `INDEX_BOOKS=0` turns it off,
on by default with the disk store): once a book's OCR is over, Haiku reads the PDF (page images included, 20 pages
a call) and writes, for each page, its topics and what its pictures show that the text doesn't. Then Sonnet
writes the book's table-talk glossary (from what it knows of the game: "rats" → Lord of the Hundreds), kept in the same
file; books played together have theirs merged ([decision](../docs/decisions/2026-12-26-glossary-per-book.md)). When every book in play has an index, `/v1/answer` goes through it. One book
goes as its PDF when the conversation has a photo (`INDEX_WHOLE_TEXT=0`: always). Otherwise books whose text is at most `INDEX_WHOLE_TOKENS` (110,000; 0 turns it off) go whole, as one cached block of text
with the figure notes, and a `not_covered` answer is asked again with 6 pages as PDF (their pictures); larger sets send
the pages a Haiku router picks from the index and glossary, plus BM25's best two, as text, and a `not_covered` answer is
asked again with up to 28 pages of text, then the PDF (the whole book, or a 12-page excerpt when the set is too big to
send). See [the decision](../docs/decisions/2026-12-06-whole-books-cached.md). Until then, answers go as before. Index,
glossary and router calls count against the daily caps (`server:index` for the builds; the router on the client's
own row).

**OCR (spec S2, #56):** each upload is checked page by page (`Engine/src/ocr/detect.ts`); pages with no real text
layer are OCR'd in the background with tesseract.js (`OCR_WORKERS`, default 1; 0 turns OCR off) and written back
into a copy of the PDF as invisible text, which replaces the upload under the same id. One book at a time, the
one whose status was asked for last first. `ocr.state`: `checking`, `queued`, `reading`, `done`, `none` (nothing to
read), `failed`, `off`. The outcome is kept with the book on disk, so a restart doesn't read it again.

**Big rulebooks are shrunk on arrival** ([`src/shrink.ts`](src/shrink.ts)): publishers' print PDFs are often
50–150 MB, mostly images. A rulebook uploaded over `SHRINK_ABOVE_MB` (20) goes
through MuPDF's `mutool clean` (`SHRINK_TOOL`; empty turns it off): images above 1.5× `SHRINK_DPI` (200) are
subsampled to it and recompressed as JPEG, fonts and page content are left alone. The copy is kept only when it
saves at least 10% and every page still reads the same words; otherwise, or when mutool is missing, fails or takes
longer than `SHRINK_TIMEOUT_SECONDS` (60), the original is kept. An upload's copy keeps the id of the bytes the app
sent (like an OCR'd copy). One book at a time; on Linux
mutool is capped at `SHRINK_MEMORY_MB` (800: it decodes the images, ~375 MB for a 21 MB book) and is the first
process the kernel kills when memory runs out, never the server. mutool works on two temporary files (the system's
temporary folder, not `/dev/shm`, which would take RAM), deleted when it ends: the only time a rulebook is on disk. Each shrink logs `{event: "shrink", outcome, bytes, keptBytes}`.
Ghostscript was tried and rejected: it rewrites fonts and loses ligatures in the text ("first" read "rst").
The droplet needs a MuPDF whose `mutool clean` has `--color-image-subsample-dpi` MuPDF 1.28.7 built from source in `/usr/local/bin` ([`scripts/install-mupdf.sh`](scripts/install-mupdf.sh)); not Ubuntu's `mupdf-tools` 1.27, which segfaults recompressing some books' images.

**Each book's language** (#102, [`src/language.ts`](src/language.ts)): detected once per book from its text layer
  (after OCR for a scan) by counting common words page by page, no model call: an ISO 639-1 code (en, fr, de, es, it,
  nl, pt, pl), `"multi"` for a book with one section per language, or `null` when there isn't enough text. Kept in
  the book's meta on disk; a book kept from before gets it on its next `GET`. The engine doesn't use it: quotes are
  verbatim, so they stay in the book's language.

**Finding rulebooks on the web** ([`src/find/`](src/find/finder.ts), [decision](../docs/decisions/2026-12-28-search-for-a-game.md)):
one Brave Search per request (PDFs only, in the player's language; no model call), then the server downloads what it
lists, four at a time, and opens each file with `mutool`. Dead links, web pages, unreadable files and second copies are left
out; at most 5 are shown; another language only when there is nothing in the one asked for. The files stay in a
temporary folder for 30 minutes, for a person's last 3 searches. Clients name a file by its hash, never by an address,
and downloads never reach a private address ([`src/find/download.ts`](src/find/download.ts)). `BRAVE_API_KEY` turns it on
(without it, and without `mutool`: 404); each search costs $0.005, is counted in the person's daily spend, and is limited to
`SEARCHES_PER_DAY` (30) each and `SEARCHES_PER_DAY_TOTAL` (100) in all. Brave's terms don't allow keeping its results.

Rulebooks are kept in memory only, never on disk (except for the seconds mutool shrinks one, above). Each one stays until `RULEBOOK_TTL_MINUTES` after its last use, and
the cache holds `RULEBOOK_CACHE_MB` in total, dropping the least recently used first. After a restart the app uploads
again (it checks with `HEAD` first).

Node 24 runs the TypeScript directly (type stripping), so there is no build step. The runtime dependencies are `pg` and the
engine's PDFium and Tesseract (both WebAssembly, with the English OCR model from npm: nothing to apt-get). The deploy installs them on the droplet from the two `package-lock.json`, with install
scripts off.

## Run locally

```sh
(cd Engine && npm install)        # the engine the server imports
cd Server
npm install
cp .env.example .env              # set ANTHROPIC_API_KEY
npm run token -- my-laptop        # prints a developer token and the DEV_TOKENS entry to put in .env
npm run dev                       # http://127.0.0.1:3002
npm test                          # against a fake upstream, no key needed
npm run typecheck
```

The rulebook sorter through it, as the app would:

```sh
cd evals
ACKSHUALLY_DEV_TOKEN=ack_... swift run bench sort --base-url http://127.0.0.1:3002
```

When Core starts sending a new request field, add it to `src/validate.ts` (and its test). Core's
`RulebookSorterTests.testRequestBodyShape` (sorting) fails first as a reminder.

## Alerts

[`src/alerts.ts`](src/alerts.ts) emails `ADMIN_EMAILS` when something needs a look. One email when a problem starts, one a day while
it lasts, one when it's over, with a link to where it gets fixed. It reads what the server already logs and counts, so it costs nothing. On with `ALERTS=1`, which the
deploy sets.

| What | When |
|---|---|
| Claude (answers, reading and sorting rulebooks, the daily review), Brave, Google's voice, Gemini (hearing questions on the web), Resend, the daily backup | 2 failures in a row; 1 when it's about money or the key |
| Spend | a day at `ALERT_DAY_USD` (3), a month at `ALERT_MONTH_USD` (30), 80% of the daily limit for everyone, a person at their daily limit |
| The database | 2 failed checks in a row, 5 minutes apart |
| The machine | disk over 85% full; under 8% of memory left, twice in a row |
| The server | 3 unexpected errors in an hour; 6 starts in an hour |

Whether the site answers is checked from outside, by [`uptime.yml`](../.github/workflows/uptime.yml) every 10 minutes or so: the website,
the server, the address older apps use, the certificate. It opens a GitHub issue labelled `outage` and closes it after. It also asks
`GET /health?alerts`, which answers 503 when an alert couldn't be emailed for 10 minutes.

Costs are our own count of the calls made through this server. A leaked key would spend without showing here: the limits set at
Anthropic, Google and Brave cover that.

## Deploy

Same setup as the other services on the droplet: PM2 behind nginx, deployed by GitHub Actions over SSH.

- Pushing `Server/**` to `main` runs [`deploy-server.yml`](../.github/workflows/deploy-server.yml): typecheck and
  tests, then [`scripts/deploy.sh`](scripts/deploy.sh) copies `src/` to `/var/www/ackshually/server-<timestamp>`,
  links the env file, restarts `ackshually-server` under PM2 on port 3002, health-checks it and keeps 3 deploys.
- Pushing `Server/nginx/**` runs [`deploy-server-nginx.yml`](../.github/workflows/deploy-server-nginx.yml): uploads
  [`nginx/nginx-config`](nginx/nginx-config), tests it (rolling back on failure) and reloads nginx.
  `ackshually.badyass.xyz` keeps its API and sends its pages to `ackshually.app`
  ([decision](../docs/decisions/2027-01-01-ackshually-app.md)).
  It forwards everything under `/api/v1/` (and `/v1/`, which older app builds call), so a new route needs nothing there unless its limits differ;
  [`test/nginx.test.ts`](test/nginx.test.ts) runs the file in a real nginx on every PR (locally only if nginx is
  installed).

Secrets: `/home/deploy/secrets/ackshually-server.env` on the droplet (see [`.env.example`](.env.example)). The accounts' ones
(`DATABASE_URL`, `RESEND_API_KEY`, `ADMIN_EMAILS`, `BRAVE_API_KEY`, `GOOGLE_TTS_API_KEY`, `GEMINI_API_KEY`) come from GitHub's `production` environment: change them there and run
the **Server** workflow, which writes them to that file ([`scripts/set-env.sh`](scripts/set-env.sh)). The
request log and daily spend live in `/var/www/ackshually/data/ackshually.db`.

### First deploy (once, by hand)

1. DNS: `A` records `ackshually.app` (at Namecheap) and `ackshually.badyass.xyz` (the address before it) → the droplet, and a
   `CNAME` `www` → `ackshually.app`.
2. GitHub settings: secrets `SSH_DEPLOY_KEY` and `SSH_KNOWN_HOSTS` in the `production` environment, which only `main`
   can use (#143), and repository variables `DEPLOY_HOST` and `DEPLOY_USER`
   (`deploy`), same values as recip.it.
3. On the droplet, as `admin`:
   ```sh
   # Env file (fill in the key; DEV_TOKENS only if a simulator or tool should reach production)
   sudo -u deploy install -m 600 /dev/null /home/deploy/secrets/ackshually-server.env
   sudo -u deploy nano /home/deploy/secrets/ackshually-server.env
   # Certificate, then an empty vhost owned by deploy so CI can update it
   # (one for the three names: a renewal needs all of them to still point here)
   sudo certbot certonly --nginx --cert-name ackshually.app \
     -d ackshually.app -d www.ackshually.app -d ackshually.badyass.xyz
   sudo install -m 644 -o deploy -g deploy /dev/null /etc/nginx/sites-available/ackshually
   sudo ln -s /etc/nginx/sites-available/ackshually /etc/nginx/sites-enabled/ackshually
   ```
4. Run the two workflows (Actions → Run workflow): **Server nginx**, then **Server**.
5. Check: `curl https://ackshually.app/health` → `ok`.

### Devices and developer tokens

Attested devices register themselves. To see or revoke them, on the droplet:

```sh
cd /var/www/ackshually/server
sudo -u deploy DATA_FOLDER=/var/www/ackshually/data npm run devices -- list
sudo -u deploy DATA_FOLDER=/var/www/ackshually/data npm run devices -- revoke device:1a2b3c4d5e6f
```

A revoked device's sessions end at once and it can't refresh (`403`).

A developer token (the simulator, a local tool):

1. On your machine, in `Server/`: `npm run token -- <name>` (e.g. `yacine-mac`). It prints the token (goes in the
   app's `Secrets.xcconfig` or Settings → Developer; only shown once) and a `<name>:<sha256>` entry.
2. On the droplet, append the entry to `DEV_TOKENS` (comma-separated) in
   `/home/deploy/secrets/ackshually-server.env`, then `sudo -u deploy pm2 restart ackshually-server`.

The server reads the env file only at startup, hence the restart (a plain one: PM2 keeps the PORT and DATA_FOLDER the
deploy script set). To revoke a developer token, delete its entry and restart: its sessions end.

### Developer subjects

To make a device a developer (its Settings show the developer sections): find its subject with `npm run devices --
list` (above), add it to `DEVELOPER_SUBJECTS` in the env file (e.g. `DEVELOPER_SUBJECTS=device:1a2b3c4d5e6f,dev:*`),
then `sudo -u deploy pm2 restart ackshually-server`. The flag comes with the next session (within
`SESSION_TTL_MINUTES`, or at the next launch); removing the subject takes it away the same way. A reinstall is a new
key, so a new subject.

### Game Night's voice

`POST /v1/speech` `{text, language: "en"|"fr"}` → `audio/wav`, from Google Cloud Text-to-Speech
([`src/speech.ts`](src/speech.ts), [decision](../docs/decisions/2026-12-29-game-night-google-voice.md)). Same sessions and daily
caps as the answers; `voiceUSD` in the usage below is its share. `GOOGLE_TTS_API_KEY` turns it on; without it, the route is a
404 and the app speaks with the phone's voice. The text is never logged.

### Hearing a question (Game Night on the web)

`POST /v1/hearing` `{audio: base64, type, language: "en"|"fr", words?}` → `{text}`, `''` when nobody spoke. Google's
`gemini-transcribe-1` writes it down ([`src/hearing.ts`](src/hearing.ts),
[decision](../docs/decisions/2027-01-01-game-night-on-the-web.md)); `words` are the game's own, as hints. At most 1 MB and 20 a
minute. It counts in the daily caps and the usage as `night`. `GEMINI_API_KEY` turns it on (not the voice's key: Google wants
one of its own); without it, the route is a 404. Neither the recording nor its words are kept or logged.

### Photos in questions

`photos` in `POST /v1/answer`: up to 4 JPEGs in base64, 1.4 MB each ([`src/photos.ts`](src/photos.ts),
[decision](../docs/decisions/2026-12-30-photos-in-questions.md)). Once there is an answer they are kept in the file store
under the account, each by its sha256: a later question's `history` names them by that, and `GET /v1/photos/<sha256>` gives
one back to that account only. Deleting the account deletes them. nginx lets 8 MB through for this.

### Admins: use, spend and daily caps on the website

The website's `/admin` page shows an admin how the app is used, spend per person (today, last 7 days) and the daily caps,
which it can change without touching the env file ([decision](../docs/decisions/2026-12-05-admin-usage-and-caps.md),
[`src/admin.ts`](src/admin.ts)).

- `ADMIN_SUBJECTS` (env): exact subjects, comma-separated. Not `DEVELOPER_SUBJECTS`: no prefixes, and a `dev:`
  subject can never be an admin (the server refuses to start with one), so a leaked developer token can't change caps.
  Every exchange and `GET /v1/me` answer `admin: true|false`.
- `GET /v1/admin/usage` → `{day, total: {usd, override, envUSD, todayUSD, todayVoiceUSD}, defaultCap: {usd, override, envUSD},
  devCapUSD, maxCapUSD, subjects: [{subject, label, platform, firstSeen, lastSeen, revoked, today: {usd, requests, voiceUSD},
  week: {usd, requests, voiceUSD}, capUSD, capOverride}]}` (UTC days; `week` is the last 7 days with today; `capUSD` null for
  `server:*`, the server's own work, which only counts in the total).
- `PUT /v1/admin/caps` `{defaultCapUSD?, totalCapUSD?, subjects?: [{subject, dailyCapUSD?, label?}]}`: a number
  sets, `null` clears (back to the env value), a missing key leaves it; $0–$100, labels ≤ 60 characters; all or
  nothing (`400` and no change on any bad value). Answers the new usage. Each change is logged (`admin_change` in the
  process log and in `engine_events`, with the admin's subject and the old and new values).
- `GET /v1/admin/insights?days=7|28|90&zone=<IANA>&team=0` → how the app is used, counted from what is already stored
  ([`src/insights.ts`](src/insights.ts)): totals only. `team=0` leaves the admins out.
- `GET /v1/admin/spend?days=7|28|90&subject=…&use=…&team=0` → what the paid services cost ([`src/spend.ts`](src/spend.ts)):
  `{days, totalUSD, perDay, uses, subjects}`, in UTC days. Each request is kept with its use: `question`, `score`, `night`,
  `read`, `find`, `review` or `tool`.
- `GET /v1/admin/reviews?days=7|28|90&team=0` → the daily review ([`src/dailyReview.ts`](src/dailyReview.ts),
  [decision](../docs/decisions/2027-01-01-daily-review.md)): `{days: [{day, asked, bad, notCovered, failed, slow, read, notes:
  [{game, question, note}]}]}`, newest first, in UTC days, never who asked. Claude Haiku reads each day once it's over (looked
  at every hour, and at a start); it logs `review`, `review_waits` (the total daily cap is reached) or `review_failed`.
- Any other session gets `403` (`permission_error`) on all of them.

Overrides live in `cap_settings` (default, total) and `subject_settings` (a subject's cap and label). The env caps
stay the defaults; the daily cap check reads the overrides on every request (a subject's own cap, else `dev:` →
`DAILY_LIMIT_USD_PER_DEV`, else the default; then the total), and a capped request still gets the 429 without
`retry-after`.

To make a device an admin: find its subject (Settings → the route row says "App Attest · device:…", or
`npm run devices -- list`), add it to `ADMIN_SUBJECTS` in `/home/deploy/secrets/ackshually-server.env`, then
`sudo -u deploy pm2 restart ackshually-server`. Removing it and restarting takes the role away at once (checked on every admin request).

### Usage

From the website: `/admin` (above). On the droplet:

```sh
sudo -u deploy sqlite3 /var/www/ackshually/data/ackshually.db \
  "SELECT day, client, COUNT(*), ROUND(SUM(cost_usd), 3) FROM requests GROUP BY day, client ORDER BY day DESC LIMIT 20"
```

Stage timings per answer (ms from the request: `documentMs` join + parse, `firstTokenMs`, `verdictMs`, `step1Ms`,
`highlight1Ms`, `completedMs`, `highlightMs` spent matching, `pagesSent`), uploads (`receivedMs` is the upload
itself; `known` = the server had the book before it expired) and HEAD misses are kept in `engine_events` (ids and
numbers only):

```sh
sqlite3 -readonly /var/www/ackshually/data/ackshually.db \
  "SELECT ts, event, json_extract(detail, '$.step1Ms'), json_extract(detail, '$.pagesSent'), detail FROM engine_events ORDER BY id DESC LIMIT 20"
```

## The app's credentials

On a device the app attests with App Attest (`AppAttestExchange` in Core, `LiveAppAttestDevice` in the app; the
key's ID in the Keychain); Release and TestFlight builds carry no token at all. The simulator can't attest, so Debug
builds can use a developer token: `App/Config/Base.xcconfig` includes the git-ignored `App/Config/Secrets.xcconfig`
(copy `Secrets.example.xcconfig`, paste a token from `npm run token -- <name>`), which feeds `ACKSHUALLY_DEV_TOKEN`
into the Debug Info.plist, or a token saved in Settings → Developer (Debug builds only). Either way it's exchanged at
`/v1/auth/dev` for a session, so it works only against a server whose `DEV_TOKENS` lists it.

The app relies on the error shapes above: 401 → a new session, then "check your access token in Settings" if that
fails too; 429 **with** `retry-after` →
"try again in N seconds"; 429 **without** it → "today's limit is reached, try again tomorrow". Keep the daily cap free
of `retry-after`, or the app shows the wrong message.

## Not yet

- **Apple's receipt / fraud metric** for App Attest (optional): would let the server see how many keys a device made.
- **Other proofs**: a user sign-in for the web app (Sign in with Apple / Google), Play Integrity (`/v1/auth/play`) if
  there's ever an Android app.
