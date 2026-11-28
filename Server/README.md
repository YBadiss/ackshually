# Server

Keeps the Anthropic API key off the phone. The app's `ClaudeProvider` (Core) sends the same streamed
`POST /v1/messages` it would send to Anthropic, with `Authorization: Bearer <app token>` instead of the key. The
server:

1. checks the token (only sha256 hashes are stored) and a per-client rate limit and daily spend cap,
2. checks the body against an allowlist of the two shapes Core sends ([`src/validate.ts`](src/validate.ts)), so a
   leaked token isn't a general-purpose Claude relay:
   - **answers** (`ClaudeProvider`): `ALLOWED_MODELS`, `max_tokens` ≤ `MAX_TOKENS`, `stream: true`, text and PDF
     blocks only, no tools;
   - **rulebook sorting** (`RulebookSorter`, spec S14): `SORT_MODELS` (Haiku), `max_tokens` ≤ `SORT_MAX_TOKENS`
     (4096), `stream: true`, one user message of text (no document), `thinking` disabled, no tools. It sends file
     names, PDF titles and the first pages' text to suggest which game each picked PDF belongs to,
3. forwards it with the real key and pins `anthropic-version`,
4. pipes the SSE stream back byte for byte, reading usage from `message_start` / `message_delta` on the way, and
   logs one row per request (tokens, cost, duration; never prompts or answers) to SQLite.

Errors come back in Anthropic's error shape, so the app shows them the same way.

## Answer engine

The server also runs the answer engine ([`Engine/`](../Engine/README.md), imported from `src/engine.ts`). The app
uploads each rulebook once and then asks by reference; the answer and its highlights come back as one stream.
These routes use the same app token, per-minute limit and daily spend cap as `/v1/messages`:

| Route | |
|---|---|
| `HEAD /v1/rulebooks/<sha256>` | 200 if the server has that PDF, else 404: upload only what's missing |
| `PUT /v1/rulebooks` | body: the PDF (≤ `MAX_PDF_MB`) → `{"id": sha256, "pages": n}` |
| `POST /v1/answer` | `{books: [{id, title, role}], gameTitle, notInPlay?, question, history?, model?, pages?: "auto"}` → NDJSON, one event per line: `first_token`, `restated_question`, `verdict`, `confidence`, `branch`, `evidence` and then its `highlight`, `step`, `completed` (or `error`) |
| `POST /v1/highlight` | `{books, gameTitle, notInPlay?, page, quote}` → the match outcome, no model call |

Rulebooks are kept in memory only, never on disk. Each one stays until `RULEBOOK_TTL_MINUTES` after its last use, and
the cache holds `RULEBOOK_CACHE_MB` in total, dropping the least recently used first. After a restart the app uploads
again (it checks with `HEAD` first).

Node 24 runs the TypeScript directly (type stripping), so there is no build step. The only runtime dependency is the
engine's PDFium (WebAssembly). The deploy installs it on the droplet from `Engine/package-lock.json`, with install
scripts off.

## Run locally

```sh
(cd Engine && npm install)        # the engine the server imports
cd Server
npm install                       # dev tools only (TypeScript, Node types)
cp .env.example .env              # set ANTHROPIC_API_KEY
npm run token -- my-laptop        # prints a token and the APP_TOKENS entry to put in .env
npm run dev                       # http://127.0.0.1:3002
npm test                          # against a fake upstream, no key needed
npm run typecheck
```

Bench through it, as the app would (the judge still calls Anthropic directly):

```sh
cd evals
ACKSHUALLY_APP_TOKEN=ack_... swift run bench run --questions questions/fixture.json --base-url http://127.0.0.1:3002
```

When Core starts sending a new request field, add it to `src/validate.ts` (and its test). Core's
`testRequestFieldsAreAllowedByServer` (answers) and `RulebookSorterTests.testRequestBodyShape` (sorting) fail first
as a reminder.

## Deploy

Same setup as the other services on the droplet: PM2 behind nginx, deployed by GitHub Actions over SSH.

- Pushing `Server/**` to `main` runs [`deploy-server.yml`](../.github/workflows/deploy-server.yml): typecheck and
  tests, then [`scripts/deploy.sh`](scripts/deploy.sh) copies `src/` to `/var/www/ackshually/server-<timestamp>`,
  links the env file, restarts `ackshually-server` under PM2 on port 3002, health-checks it and keeps 3 deploys.
- Pushing `Server/nginx/**` runs [`deploy-server-nginx.yml`](../.github/workflows/deploy-server-nginx.yml): uploads
  [`nginx/nginx-config`](nginx/nginx-config), tests it (rolling back on failure) and reloads nginx.

Secrets: `/home/deploy/secrets/ackshually-server.env` on the droplet (see [`.env.example`](.env.example)). The
request log and daily spend live in `/var/www/ackshually/data/ackshually.db`.

### First deploy (once, by hand)

1. DNS: an `A` record `ackshually.badyass.xyz` → the droplet.
2. GitHub repo settings: secrets `SSH_DEPLOY_KEY` and `SSH_KNOWN_HOSTS`, variables `DEPLOY_HOST` and `DEPLOY_USER`
   (`deploy`), same values as recip.it.
3. On the droplet, as `admin`:
   ```sh
   # Env file (fill in the key and the APP_TOKENS from `npm run token -- <device>`)
   sudo -u deploy install -m 600 /dev/null /home/deploy/secrets/ackshually-server.env
   sudo -u deploy nano /home/deploy/secrets/ackshually-server.env
   # Certificate, then an empty vhost owned by deploy so CI can update it
   sudo certbot certonly --nginx -d ackshually.badyass.xyz
   sudo install -m 644 -o deploy -g deploy /dev/null /etc/nginx/sites-available/ackshually
   sudo ln -s /etc/nginx/sites-available/ackshually /etc/nginx/sites-enabled/ackshually
   ```
4. Run the two workflows (Actions → Run workflow): **Server nginx**, then **Server**.
5. Check: `curl https://ackshually.badyass.xyz/health` → `ok`.

### Add or revoke a device

1. On your machine, in `Server/`: `npm run token -- <device>` (e.g. `ipad`). It prints the token (goes in the app;
   only shown once) and a `<device>:<sha256>` entry.
2. On the droplet, append the entry to `APP_TOKENS` (comma-separated) in
   `/home/deploy/secrets/ackshually-server.env`, then `sudo -u deploy pm2 restart ackshually-server`.

The server reads the env file only at startup, hence the restart (a plain one: PM2 keeps the PORT and DATA_FOLDER the
deploy script set). To revoke a device, delete its entry and restart.

### Usage

```sh
sudo -u deploy sqlite3 /var/www/ackshually/data/ackshually.db \
  "SELECT day, client, COUNT(*), ROUND(SUM(cost_usd), 3) FROM requests GROUP BY day, client ORDER BY day DESC LIMIT 20"
```

## The app's token

The app sends `Authorization: Bearer <token>` to `https://ackshually.badyass.xyz` by default. The token is **built into
the app**: `App/Config/Base.xcconfig` includes the git-ignored `App/Config/Secrets.xcconfig` (copy
`Secrets.example.xcconfig`, paste a token from `npm run token -- <name>`), which feeds `ACKSHUALLY_APP_TOKEN` into
Info.plist, where `ServerConfig` reads it. Without the file the app still builds; it then needs a token override or an
API key in Settings → Developer.

**Risk:** a bundled token is readable by anyone who has the app binary (it sits in Info.plist). That's acceptable for
our own devices and TestFlight, not for a public release (App Attest, below). Revoking it means removing its hash
from `APP_TOKENS`, generating a new one, and rebuilding the app with it; every install of the old build stops working.

The app relies on the error shapes above: 401 → "check your access token in Settings"; 429 **with** `retry-after` →
"try again in N seconds"; 429 **without** it → "today's limit is reached, try again tomorrow". Keep the daily cap free
of `retry-after`, or the app shows the wrong message.

## Not yet

- **App Attest** before a public release: today the token is a shared secret bundled with the build, fine for our own
  phones and TestFlight but extractable from a public build. With App Attest the app gets a short-lived token only after Apple vouches for it.
