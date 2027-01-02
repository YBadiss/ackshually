# Find Online: localised editions, any site (#102)

**What prompted it:** the owner searched for Root in French in the app and got only English results. A plain web
search for "root jeu de societe regles pdf" finds the French books straight away:
- the Livret d'apprentissage on play-in.com, a French retailer;
- the same booklet on ilo307.com, under Matagot's product code `MT-ROOT-001`.

Matagot is Root's French publisher. Its site has no rules page.

**Why the search missed them:**
- It looked for the original publisher and searched in English.
- The server dropped every row the model didn't call the publisher's or an official distributor's, and the prompt
  said a retailer never counts, even one hosting the publisher's file.

**What changed (owner's rule, 2026-12-01):**
- The prompt first finds who publishes the game in the asked language (the localiser) and searches in that
  language, with its own words for the rules.
- Any site hosting the PDF may be listed: a retailer, a rules site or a community site.
- `isOfficial` is now information, not a filter. The app ticks those rows: the publisher's own file, wherever it's
  hosted.
- These stay out: rehost and document-sharing sites (the server's `blockedHosts`, with Calaméo, Studocu and
  DocPlayer added), login-only files (BoardGameGeek stays a link) and pirated copies of paid products.
- One row per book, so the app never ticks the same book twice.
- Every link must come from a page fetched in this search, as before (a link the model remembers is refused).

**The set:** `questions/find-online.json` gains three localised editions, each checked by hand on 2026-12-01 (see
`checked`):
- **Root in French** (Matagot): requires both the Livret d'apprentissage and La Loi de Root.
- **Wingspan in French** (Matagot): `MT-WING-001_REGLES.pdf` on ilo307, and a copy on 1jour-1jeu.
- **Wingspan in German** (Feuerland, "Flügelschlag"): `Fluegelschlag_DE_Regel_V2-0.pdf` on feuerland-spiele.de.

**Scoring changes:**
- A game can list `fileHosts`: sites known to carry the publisher's file. A core book found there and marked
  official counts.
- "Rehosts refused" becomes **Kept out**: no blocked host, no BGG download, nothing matching a game's `excluded`
  patterns. Rows on other sites are listed in the notes to check by hand; they don't fail.
- English Wingspan was "no official PDF" (Stonemaier's rulebooks sit in a Dropbox folder). It now expects
  Stonemaier's rulebook from 1jour-1jeu's files page.
- Azul in German also accepts Asmodee's second file host (`asmodee-resources.azureedge.net`).
- The eval's download size cap now matches the server's `FETCH_MAX_MB` (150 MB; it was 50 MB).

**Before:** main's prompt and row checks (#110), re-scored with the new set. **After:** this change. Both runs were
Opus 5.5 at effort medium on 2026-12-01, with `--download`:
`ANTHROPIC_API_KEY=… node evals/find-online/run.ts --label after --download --parallel 4`.

| Run | Core rules | Add-ons | Old versions | Kept out | Downloads | Time / search (median, p90) | Cost / search (median, mean) | Total |
|---|---|---|---|---|---|---|---|---|
| before | 11/16 | 14/14 | 4/4 | 16/16 | 18/20 | 29 s, 120 s | $0.44, $0.46 | $7.39 |
| **after** | **16/16** | 14/14 | 4/4 | 16/16 | 30/32 | 28 s, 40 s | $0.42, $0.48 | $7.65 |
| French and German only: before | 3/6 | 6/6 | 2/2 | 6/6 | 8/9 | 44 s | $0.79, $0.66 | $3.95 |
| French and German only: after | **6/6** | 6/6 | 2/2 | 6/6 | 15/16 | 39 s | $0.62, $0.58 | $3.49 |

Reports: [report-before.md](report-before.md) and [report-after.md](report-after.md), with every row. The before
report was re-scored, so its downloads line is missing; the counts above come from `results-*.jsonl`.

## Per game

- **Root in French:**
  - Before: La Loi de Root from ilo307 (the model took it for Matagot's Quebec distributor) and Matagot's corrected
    cards (gone from the site), plus the note "the matching Livret d'apprentissage was not found on an official
    site".
  - After: the Livret d'apprentissage and La Loi de Root, both Matagot's files on 1jour-1jeu ("Matagot's file,
    hosted by 1jour-1jeu"), then Leder's English books. All download.
  - Play-in's copy isn't listed, because the model now gives one link per book.
- **Wingspan in French:**
  - Before: no French file, only BGG and Stonemaier links.
  - After: Matagot's Règles du jeu and Appendice from ilo307.
  - The Règles du jeu file is 83 MB. The eval's old 50 MB cap failed it; the server's import takes up to 150 MB and
    then shrinks the file.
- **Azul in German:**
  - Before: English rulebook only, noted "No official German PDF found".
  - After: Asmodee's German Spielanleitung, then the English one.
- **English Wingspan:** after, Stonemaier's rulebook and appendix from 1jour-1jeu, marked official.
- **The English games** keep their results. With one row per book, no book is listed twice.
- **Kept out:**
  - Nothing from a rehost.
  - Kingdom Death's 1.6 rulebook (sold separately) stays a BGG link and a shop page, never a download.
  - The made-up game still gives no rows.

## Stability

An intermediate prompt failed on a repeat of the six French and German searches: 4/6.
- **Root in French:** every row was refused. The model wrote real 1j1ju links from memory without fetching the page
  that lists them.
- **Azul in French:** it never opened Next Move's page and listed only a fan site.

The final prompt fixes both: read the publisher's page before answering, read a retailer's or rules site's page to
get its links, and only give links seen in this search. On those six searches it went 6/6 again, then 6/6 in the
full "after" run.

## Decision

"Find Online: any site" ([removed since](../../../docs/decisions/2026-12-05-remove-find-online.md)).
- Ship the new prompt and row rule. The search model stays on Opus.
- Cost per search is about the same: $0.42 median, against $0.44 before.
- French and German searches are cheaper ($0.62 median, against $0.79): the model stops searching for a publisher
  page that doesn't exist.
