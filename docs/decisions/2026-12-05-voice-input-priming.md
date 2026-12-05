# Voice input: the session's language and the game's words

*Amended by [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md): Find Online's field (and its dictation) is gone.*

**Decision.** Dictation (S3, and Find Online's field) listens in the session's language (Find Online: the search's), falling
back to the device's, then US English. It is primed with the game's title and its books' glossary terms (rulebook terms,
then table talk; deduplicated, at most 100), which the app reads from the server's new `POST /v1/rulebooks/glossary`
(`{books, gameTitle}` like `/v1/answer` → `{terms}`; no model call, empty until the glossary is built during the game's
first answers) and caches per set of books. The default engine is `SpeechAnalyzer` + `DictationTranscriber` with the
terms as contextual strings. Developers can pick another in Settings → Voice Engine to compare on a phone:
`SpeechTranscriber` (no hints) with the transcript snapped to close glossary terms afterwards, or the legacy
`SFSpeechRecognizer` with contextual strings. An engine unavailable for the language (or whose model isn't installed
yet; it is downloaded in the background) falls back to the next; a label under the field says which one listens.

**Why.** Apple dictation with the device locale and five hard-coded English Root terms missed French words and
game-specific names.

**Replaces.** `SFSpeechRecognizer(locale: Locale.current)` with a fixed English contextual-strings list. A custom
`SFSpeechLanguageModel` is the next step if this isn't enough.
