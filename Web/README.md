# Web trial

Rulebooks and answers in the browser with Remix 3.5 and PDF.js 6 (#141): do the app's interactions work on a real
phone? Not deployed, and not the web app yet: no sign-in, no calls to the real server or to a model. Looks are plain on
purpose (`app/trial.css`; the comments there mark what the interactions need).

```sh
(cd ../Engine && npm ci)   # places the highlights
npm ci
npm start                  # http://localhost:44100
HOST=0.0.0.0 npm start     # also reachable from a phone on the same Wi-Fi; prints its addresses
```

The first start makes a picture of every page (`mutool` and `ffmpeg`, about 5 s a book, kept in `.cache/`): books open on
those, and PDF.js then draws the sharp version over them. PDFs come from `assets/rulebooks/` (git-ignored), or
`RULEBOOKS_DIR`. PDFs added on the page stay in `.cache/added/`; delete it to forget them.

## Scripted answers

`app/scripted/conversations.ts` has one conversation for Azul, Power Grid and Dune: Imperium. A typed question gets the
answer that shares the most words with it, otherwise the next one. Other books point at a sentence on three pages. The
server streams the engine's own events, highlights included, at a realistic pace.

- `?pace=0.2`: faster answers.
- `?voice=scripted`: pretends to hear a question, for tests.
- `?mainthread`: turns off PDF.js's drawing worker, to compare.

## Microphone

Browsers only give it to https pages (or localhost). The same port answers https with a certificate made on this Mac, so
each phone warns once: open `https://<the Mac's address>:<port>`, then *Advanced › Proceed* (Chrome) or *Show Details ›
visit this website* (Safari).

The browser turns the speech into text (`SpeechRecognition`); this server gets the words, never the audio.

| Browser | Works? | Where the audio goes |
|---|---|---|
| Chrome, Android | Has the API; not tried on a phone yet | Google (no on-device mode there) |
| Safari, iPhone | Has the API, needs Dictation on; not tried on a phone yet | Apple, possibly on the device: not documented |
| Chrome, computer | Has the API; not verified (headless Chrome hears nothing) | Google |
| Firefox | No API: says so, and the keyboard's own microphone still works | – |

## Where things are (`app/actions/public/`)

- `rulebook-viewer.tsx`: owns what's shown. `answer-sheet.tsx`, `ask-bar.tsx`: plain views of it.
- `sheet.ts` + `sheet-heights.ts`: moves the sheet; decides heights and who gets a drag. `shelf.ts`: the cards.
- `page-renderer.ts`: the rulebook. `answer-state.ts`: stream events to screen. `layers.ts`: the Back button.
- `voice.ts`, `keyboard.ts`, `add-books.tsx`: speech, the on-screen keyboard, adding PDFs.

## Tests

```sh
npm test                                              # the logic, under a second
URL=http://localhost:44101 npm run check:browser      # every interaction, headless Chrome with real touches, ~80 s
URL=… npm run check:browser sheet cards               # some of them
```

The browser checks need Google Chrome and a running server, and measure positions frame by frame.
