# Add a Game: our own list of rulebook links, before the web search

**Decision (owner, 2027-01-01):** we keep a list of well-chosen rulebook links for about 1,000 games. Add a Game looks
there first, and searches the web for everything else.

- **The list** is [`Server/src/find/rulebooks.tsv`](../../Server/src/find/rulebooks.tsv): one line per game and language, English
  and French. Links only: no PDF, page image or excerpt of someone else's rulebook in the repo, and no stock of them on the server.
- **Only official files:** the publisher's, or its distributor's in a country. For traditional card and board games, the
  game's federation or a card maker. Shops, 1jour-1jeu and fan sites are left out: we can't check their rights, and the web
  search still finds them. Classic card games without an official file get
  [a rulebook we write](2027-01-01-our-own-card-game-rulebooks.md). Any other game with no good link stays in the list with an empty link, so nobody looks again for nothing.
- **Each file was opened and looked at** before it went in. What "best version" means and how to pick one:
  [docs/rulebook-links](../rulebook-links/README.md).
- **Which games:** our own choice, from well-known games, prize winners, publishers' catalogues and classic card games.
  Not BoardGameGeek's ranking: its data needs an approval and is for non-commercial use.
- **A whole name** typed shows the list's rulebook alone, with no web search. To see others, type more ("catan 2015").
  **A part of a name** ("brass") shows the list's games that fit, three at most, then the web's results.
- **A link that fails** falls back to the web search by itself.
- **A weekly check** (the *Rulebook links* workflow) fails when a link is dead or gives another file.
- **Dropbox, Google Drive and sites closed to robots:** some publishers keep their rules there. The server doesn't download from
  them; the list notes the address, without using it.

**Why:** the search often put a fan's summary, an old edition or the wrong game first. On 50 games, the publisher's own file,
when there was one, was better than the search's first result half the time, and never worse.

**Cost:** none to build or use. A game on the list saves a $0.005 search.

**Replaces:** the "No list of our own" part of [2026-12-28 Add a Game](2026-12-28-search-for-a-game.md).
