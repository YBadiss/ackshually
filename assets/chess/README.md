# The rules of chess

The rulebook of the game every account starts with ([decision](../../docs/decisions/2026-12-28-starter-game.md)). Words
and drawings are ours; the fonts are Fraunces and Figtree, cut down to the letters used (OFL, licences in `fonts/`).

```sh
node assets/chess/build.mjs     # writes out/chess-en.pdf and out/chess-fr.pdf (needs Chrome)
```

`en.mjs` and `fr.mjs` are the texts, `pages.mjs` the pages, `drawings.mjs` the pieces and boards, `book.css` the look.
Check the rules against the [FIDE Laws](https://handbook.fide.com/chapter/E012023), but never copy their text.

**A new edition.** A book is known by its bytes, and accounts keep the edition they have, so never overwrite a shipped
PDF. Build, look at every page (nothing may touch the page number), copy the files to `Server/src/starter/` under a new
name, then add them in `Server/src/starter.ts` and `Server/test/starter.test.ts` (their ids, and a few quotes with their
page). The old files stay.
