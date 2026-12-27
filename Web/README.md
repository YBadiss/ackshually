# The web version

Remix 3 pages in front of the Ackshually server ([`Server/`](../Server/README.md)), which has the accounts, games, books
and answers. Why it is a program of its own: [decision](../docs/decisions/2026-12-27-web-site.md). Plan: #158.

```sh
(cd ../Engine && npm ci); (cd ../Server && npm ci); npm ci
npm run dev            # http://localhost:44100, with the real server on a throwaway database; prints the emails
npm test               # the same server, in-process
npm run check:browser  # the pages in a headless Chrome, with real touches; SHOTS=<folder> saves pictures
```

Tests need Postgres (`brew install postgresql@17`). Nothing in them calls a model or sends an email.

| | |
|---|---|
| `app/routes.ts`, `app/controller.tsx` | every address, and what it does |
| `app/person.ts` | staying signed in: the cookie, and the server's one-hour sessions |
| `app/api.ts` | calls to the server |
| `app/pages/` | pages made here; `app/public/` runs in the browser too |
| `app/public/words.ts` | the texts, in English and French (a test finds missing ones) |
| `app/app.css` | styles; colours and corners come from `design/tokens.css` |

**Settings** (environment): `PORT`, `HOST`, `API_URL` (default `http://127.0.0.1:3002`), `TRUST_PROXY=1` behind nginx.

**Deploying:** merging to `main` runs `scripts/deploy.sh` (`.github/workflows/web.yml`).
