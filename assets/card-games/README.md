# Our rulebooks for classic card games

Some classic games have no official rulebook that we can link to. For those we write our own
([decision](../../docs/decisions/2027-01-01-our-own-card-game-rulebooks.md)), as we did for [chess](../chess/README.md): our words, our
drawings, fonts we may ship (Fraunces and Figtree, OFL, licences in `fonts/`).

```sh
node assets/card-games/build.mjs scopa          # out/scopa-en.pdf and out/scopa-fr.pdf (needs Chrome); no name: every game
node assets/card-games/build.mjs --ship scopa   # the same, into Server/src/find/ours, where the server offers them
```

After `--ship`, give the book its line in `Server/src/find/rulebooks.tsv`: source `ours`, link `ours:scopa-en.pdf`, its pages and bytes.

## Writing one

One file per game in `games/`; `scopa.mjs` is the example. `game` is its name in `rulebooks.tsv` (a book may serve several: `coinche` is also Contrée's), `cover` five cards (three to
seven), `en` and `fr` the texts (one is enough when the other language has an official file).

- **Right first.** People settle arguments with it. Read at least two independent sources, name them at the top of the file, and say
  there where they differ. Never copy or closely follow their sentences: the rules are everyone's, the wording isn't.
- **One clear version,** the most played one in that language's countries. Every other common way goes in the last section, "Settle It
  Before You Deal" / "À décider avant de donner". The main text never says "usually" or "some players".
- **Whole.** The deck, card order and values, dealing, whose turn, what is allowed and compulsory, the end of a deal, scoring, ties, the end
  of the game, and what happens with a mistake when the game has a known penalty. A beginner can play from it.
- **Plain and short,** a little humour in the subtitle and the lead only. 4 to 8 pages, more only for the big games (Skat, French Tarot). Sentence case for `h`, title case for English
  section titles. French says "vous", with ’ and « ». Both languages say the same thing.
- **Suits in words** ("the queen of spades"): a quote is found in the page's text, and ♠ isn't in our fonts.
- Draw cards where they help: what beats what, an example of a play, a scoring hand.

Blocks: `'text'` (may hold `<b>`), `{ h }` a heading, `{ ul: [] }`, `{ ol: [] }`, `{ cards: [], caption }`, `{ table: [[]], heads: [] }`,
`{ box: 'title', text: [] }`. Cards are described at the top of `cards.mjs`. `newPage: true` on a section starts a page.

Then build, and look at every page.
