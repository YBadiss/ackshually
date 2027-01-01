# The web version

Remix 3 pages in front of the Ackshually server ([`Server/`](../Server/README.md)), which has the accounts, games, books
and answers. Why it is a program of its own: [decision](../docs/decisions/2026-12-27-web-site.md). Plan: #158.

```sh
(cd ../Engine && npm ci); (cd ../Server && npm ci); npm ci
npm run dev            # http://localhost:44100, with the real server on a throwaway database; prints the emails
npm test               # the same server, in-process
npm run check:browser  # the pages in a headless Chrome, with real touches; SHOTS=<folder> saves pictures
```

Tests need Postgres (`brew install postgresql@17`). Nothing in them calls a model or sends an email: a scripted one
(`test/support/model.ts`) answers. The browser checks also need Chrome, `mutool` and the three rulebooks they quote, in
`RULEBOOKS_DIR` (default `../assets/rulebooks`). They measure positions frame by frame; name some to run only those.

| | |
|---|---|
| `app/routes.ts`, `app/controller.tsx` | every address, and what it does |
| `app/join.tsx`, `app/code.ts`, `app/invites.ts` | an invitation link and what follows; the code by email; making links in Settings |
| `app/person.ts` | staying signed in: the cookie, and the server's one-hour sessions |
| `app/api.ts` | calls to the server |
| `app/library.ts`, `app/my-library.ts` | games, sessions and answers: the iPhone app's rules, and a copy in memory kept up to date |
| `app/games.tsx`, `app/change-game.ts` | the pages of the games, and what their forms and the reader ask for |
| `app/starter.ts` | Chess, which comes with a new account, and the questions to try on it |
| `app/public/add/`, `app/add-books.ts` | adding games: `find-game.tsx` looks for a game's rulebook on the web (`finding.ts` reads the results), and for PDFs someone has, `upload.ts` sends them, `batch.ts` sorts them into games, `add-books.tsx` shows it; nothing is saved before Add |
| `app/pages/front.tsx`, `app/pages/how-it-works.tsx` | the look of signing in and joining: the form, and the three steps and Game Night beside or under it (also linked from Settings); `app/public/how-it-works.ts` plays them while they're on screen |
| `app/problems.tsx` | the page for an address that leads nowhere, or something that broke |
| `app/settings.tsx`, `app/look.ts` | Settings, and the colours chosen for this browser (a cookie) |
| `app/public/viewer/` | the reader. `rulebook-viewer.tsx` owns what's shown; `sheet.ts`, `shelf.ts` and `page-renderer.ts` (PDF.js) move and draw; `answer-state.ts` turns events into an answer; `layers.ts` is the Back button |
| `app/public/viewer/night/`, `app/night.ts` | Game Night, over the reader: `game-night.ts` is the button's rules (the iPhone's `GameNightModel`), `microphone.ts` records, `speaker.ts` says the lines, `night-screen.tsx` shows it; `night.ts` passes recordings and lines to the server |
| `app/pages/` | pages made here; `app/public/` runs in the browser too |
| `app/public/words.ts` | the texts, in English and French (a test finds missing ones) |
| `app/app.css`, `app/viewer.css` | styles; colours and corners come from `design/tokens.css` |

**Settings** (environment): `PORT`, `HOST`, `API_URL` (default `http://127.0.0.1:3002`), `TRUST_PROXY=1` behind nginx.

**Deploying:** merging to `main` runs `scripts/deploy.sh` (`.github/workflows/web.yml`).
