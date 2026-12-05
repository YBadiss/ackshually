# A game is played in one language: each book has a language, each session picks one

*Amended by [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md): Find Online is gone, so its language picker and search model below no longer apply.*

**Decision (#102, first part):**
- **Each rulebook has a language**, detected once per book (sha256) on the server from its text layer, after OCR for
  a scan: common-word counts per page, no model and no dependency (`Server/src/language.ts`). The result is an ISO
  639-1 code, `multi` (a book with one section per language) or unknown (`null`: no text yet, image-only). It's kept
  with the book's meta on disk and returned on upload (`PUT`), `HEAD` (`x-rulebook-language`), `GET`, Find Online's
  fetch (`x-rulebook-language`) and import (`sorted` and `ready` lines). Books uploaded before this get it lazily on
  the next `GET`, which the app already makes. The user can change it in the app (S14 review, game page).
- **A game can hold books in several languages** (Root's French books and its English books); a **session plays one
  language**. The game page asks for the language first (only languages with a core book; hidden when the game has
  one), then the books in that language (core always on, add-ons ticked as today). Answers in that session use only
  that language's books; the session shows the language as a flag (the language's usual region, e.g. 🇫🇷 for
  French, else the code; VoiceOver reads "French"). A `multi` or unknown book counts for every language, so it's
  never lost.
- **Find Online takes a language**: the device's by default, with a picker next to the query. The search lists the
  books in that language first (official translations by the publisher or its localiser count as official) and the
  original-language books after them, every row with its language; the app marks rows in other languages.
- **The search model is Opus 5.5** (`SEARCH_MODEL`, effort medium). *Amended by [2026-12-02 API spend](2026-12-02-api-spend.md):
  Opus in production only, Sonnet everywhere else.* On the eval
  (`evals/results/2026-12-01-find-online-opus-languages`, 13 searches, 3 in French or German) Opus found every book
  in the asked language (13/13 core) where Sonnet missed Azul's German rules (12/13); Opus costs ~2× ($0.40 vs $0.19
  median) and takes ~7 s longer (30 vs 23 s median). Searches happen once per game added.
- **Nothing changes in the answer engine**: quotes are copied verbatim from the page, so quotes and highlights stay in
  the book's language; the answer itself follows the question's language, as before. *Amended by
  [2026-12-02 Answers in the app's language](2026-12-02-answers-in-app-language.md): the answer is written in the
  app's language.*

**Why:** Owner (2026-12-01): "play a game in a chosen language by using a different set of rulebooks". Separate
games per language would duplicate covers, sessions and history for what is one game; mixing languages in one
session would put French quotes under an English question for no reason. A heuristic is enough to tell rulebook
languages apart (tested on generated French, German, English and Spanish text) and costs nothing at upload; a model
call would only be worth it for languages the word lists don't cover, which then show as unknown and can be set by
hand.

**Open:** app UI localisation (String Catalog, dictation and read-aloud languages) stays in #102. OCR reads English
only (tesseract.js `eng`): accented French and German scans read with some errors; adding `fra`/`deu` models is a
follow-up once a scanned non-English book shows up.

**Replaces:** Find Online's "one language: English unless the user wrote in another" and the Sonnet search model
(`2026-11-29-find-online-sonnet-medium`).
