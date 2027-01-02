# Picked rulebook links: how the list is made

The list is [`Server/src/find/rulebooks.tsv`](../../Server/src/find/rulebooks.tsv)
([decision](../decisions/2027-01-01-picked-rulebook-links.md)). One line per game and language, English and French:

- **game, other names:** how players may type it. The first other name is the French one.
- **source:** `publisher` (also its distributor in a country, a game's federation, a maker of cards or boards), `publisher, on
  Dropbox`, `publisher, on Google Drive`, `publisher, closed to robots` (its robots.txt says so), `ours` (a [rulebook we wrote](../../assets/card-games/README.md),
  link `ours:` and its file name) or `none`.
- **link, pages, bytes, checked:** the file, as it was when someone last opened it: the file's own address (Dropbox: `dl=1`; Google
  Drive: `https://drive.google.com/uc?export=download&id=…`), not a folder's. Empty when there is none.
- **notes:** the edition, flaws, or why there is no link (with the address when the site didn't answer: try those again).

## What "best version" means

In this order:

1. The right game (not a spin-off or an expansion) in the right language.
2. From the publisher, its distributor in that country or, for a traditional game, its federation or a card maker.
3. Complete: the full rules, not a summary or a player aid.
4. The current edition.
5. Readable on a phone: sharp, single upright pages in reading order; no long strips or wide spreads when there is a choice.
6. Real text in the file, not pictures of pages.
7. Our server can download it within its limits (25 seconds, 150 MB).

## How to pick one

1. Look for the publisher's rules page, then search the web for the game's name and "rulebook" or "règle du jeu".
2. One request every 3 seconds per site at most. Publishers' files on Dropbox, Google Drive and sites closed to robots are fine
   ([decision](../decisions/2027-01-02-dropbox-drive-and-closed-sites.md)): open the one file you need, never crawl. Never get
   around a sign-in or a bot check.
3. Download the candidates outside the repo. Check that each file is whole (a cut-off download looks like blank pages).
4. Look at the cover and at least one inner page. Check the game, edition, language, page shape and text.
5. Keep the best by the order above. Write down the link, where it comes from and any flaw.
6. Nothing passes: write `none` and why. Add a Game then searches the web.

## First results (2027-01-01)

On the first 50 games (74 rulebooks), the publisher had a good file for 52. It was better than the web search's first result for
26, and the same for the other 26. "Better" and "same" are judgements from the cover and, for most, one inner page.

For the full list, each file's cover was looked at, for many an inner page too, and its language checked from its text.
