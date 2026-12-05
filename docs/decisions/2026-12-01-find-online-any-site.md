# Find Online: localised editions, and any site that hosts the PDF

**Superseded by:** [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md) (Find Online was removed; ＋ → Search the Web / Paste a Link).

*Amends [2026-11-29 Find Online](2026-11-29-find-online.md): its "official sites only" row check.*

**Decision (owner, 2026-12-01, #102):**
- **Localised editions first.** The search first finds who publishes the game in the asked language (Matagot for Root
  and Wingspan in French, Feuerland for Wingspan in German). It then searches in that language, with the local title
  and that language's words for the rules ("règles", "livret d'apprentissage", "VF"; "Spielregel", "Anleitung").
  It doesn't send English queries with a language filter.
- **Any site may be listed:** the publisher, a localiser or distributor, a retailer, a rules site or a community site.
  Every row shows its site (`sourceDomain`, from the URL).
- **"Official" is information, not a filter.** `isOfficial` is true when the file is the publisher's or localiser's
  own rulebook, wherever it's hosted (its product code or name in the file name or on the page, a retailer's rules
  download). The app ticks those rows; it leaves the others (a fan translation, a summary, unsure) unticked but
  visible.
- **What stays out, enforced by the server:**
  - rehost and document-sharing sites (`blockedHosts`: Scribd, Calaméo, Issuu, Studocu, DocPlayer, file lockers…);
  - login-only files (BoardGameGeek stays a link);
  - links the search didn't see (no guessed or remembered URLs).
- **Asked of the model only:** pirated copies of paid products (a scan of a book sold separately).
- **One row per book**, its best link, so the app never imports the same book twice.
- **Download checks are unchanged:** the SSRF guard, PDF magic bytes, ≤ 150 MB, the title or first pages match the
  game.

**Why:**
- Searching Root in French returned only English books, while a plain web search finds Matagot's French booklets
  on Play-in and ilo307.
- Localisers often have no rules page of their own; retailers and rules sites host their files unchanged.
- The server dropped every such row as "not official".
- The eval ([2026-12-01 find-online-any-site](../../evals/results/2026-12-01-find-online-any-site/README.md)):
  - core rules went from 11/16 to 16/16;
  - the French and German searches went from 3/6 to 6/6;
  - cost per search was about the same ($0.42 median, against $0.44 before).

**What it replaces:** the 2026-11-29 rule "official sites only; a shop or retailer is not a distributor, even if it
hosts the rules", and the server's rejection of rows not marked official.

**Open:** a book whose only host is very large or blocks app downloads has no second link, since there is one row per
book. The import's failure row already offers Open in Browser.
