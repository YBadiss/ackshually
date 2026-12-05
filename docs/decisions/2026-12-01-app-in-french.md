# The app in French and English

*Amended by [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md): Find Online's server error codes are gone with it.*

**Decision (owner, 2026-12-01, #102, app UI language):** the app ships in English (development language) and French. It follows the device language and iOS's per-app language (Settings → ackshually → Language), so it has no in-app picker.

- **One String Catalog per kind:** `App/Sources/Resources/Localizable.xcstrings` (every string the app shows) and `InfoPlist.xcstrings` (the permission prompts). Both are in the app target through `project.yml`, with `CFBundleLocalizations: [en, fr]`.
- **Where text is made:**
  - Views use literal keys (`Text("…")`, `Button("…")`), which Swift extracts as `LocalizedStringKey`.
  - Models and helpers that build text use `String(localized: "…", comment: "…")`. A leaf view taking a `String` shows it as given: it's already localized, or it's data (a game's or a book's title).
  - Parameters that only ever get literals are `LocalizedStringKey` (`PageHeading`, `GroupedSection`, `CredentialField`).
- **Numbers and dates:**
  - Plurals are catalog variations (`"%lld questions"`: one / other). Strings are never built by concatenation.
  - Lists use `ListFormatStyle` ("Riverfolk et Underworld").
  - Dates, relative dates and file sizes use `FormatStyle`.
  - When a singular has no number ("Delete Game" / "Delete Games"), it gets its own key: Xcode requires the number in a plural's "other" form.
- **Translator comments** on every string whose context isn't obvious, and on every placeholder.
- **Vocabulary (French):**
  - jeu (game), partie (session), règles / livret de règles (rulebook), extension (add-on), base (core), Mes jeux (My Games).
  - Nouvelle partie / Terminer la partie / Reprendre la partie, Parties précédentes.
  - p. 14 with a space; « guillemets ».
- **Not translated:**
  - Answers: they follow the question's language. The demo answer is the English sample's. *Amended by
    [2026-12-02 Answers in the app's language](2026-12-02-answers-in-app-language.md): answers are written in the
    app's language.*
  - The engine's diagnostics in Answer Details (match details, JSON).
  - Find Online's row notes: the model writes them.
- **Server errors are codes, not text.** The server sends a stable `code` (and `params`) with every Find Online failure, and the app maps the code to its own localized text (`ServerErrorText`). Any frontend can do the same, and the server needs no `Accept-Language`.
  - The codes: `FetchCode` in `Server/src/find/download.ts` (`not_pdf`, `wrong_game` {game}, `too_big` {maxMB}, `site_blocked`, `site_error` {status}…), plus `failed`, `bad_request` and `search_stopped`.
  - HTTP errors carry `error.code` too (`rate_limited`, `daily_limit`). The app already maps those by status.
  - The English `message` stays, as the fallback for an older app or a code the app doesn't know yet.
- **Checks:**
  - `App/Scripts/strings.py check <DerivedData>` runs in CI's Unit job and takes under a second. It syncs the build's extracted strings into a copy of the catalog, and fails on a string not in the catalog, a stale one, or one without French.
  - `strings.py sync` updates the catalog after a change.
  - `LocalizationTests` resolves French and the plurals in both languages.
  - The suites don't run a second time in French, because CI time matters more. Previews named "French" cover the main screens.
- **Strings only compiled in Release** (inside `#if !DEBUG` or `#else`) aren't extracted by the Debug build the check reads. Keep localized strings outside `#if`, as `RouteStatus` does.

**Why:** French players first (the owner's group). A String Catalog is Xcode's native format: one file, plural variations, and translation state that a script can check.

**Replaces:** nothing. Before this, every string was hard-coded English. Game and rulebook languages are a separate decision (#102, game language thread).
