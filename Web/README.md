# Web trial

Rulebooks in the browser with Remix 3.5 and PDF.js 6: does a real rulebook scroll smoothly on a phone, with highlights
in the right place? (#141). Not deployed, and not the web app yet: no sign-in, no server calls.

```sh
(cd ../Engine && npm ci)   # places the highlights
npm ci
npm start                  # http://localhost:44100
HOST=0.0.0.0 npm start     # also reachable from a phone on the same Wi-Fi
```

The first start makes a picture of every page (`mutool` and `ffmpeg`, about 5 s a book, kept in `.cache/`): books open on
those, and PDF.js then draws the sharp version over them. PDFs come from `assets/rulebooks/` (git-ignored), or `RULEBOOKS_DIR`. Highlights are the eval questions' verified
quotes. `?mainthread` on a book's page turns off PDF.js's drawing worker, to compare.
