# The session's language picker sits on the New Session line, flags only

**Decision (owner, 2026-12-01, #102):** on the game page (S13), the language picker of a game with books in several
languages is on the "New Session" heading's line, right-aligned: a segmented control with each language's flag and no
name ("🇬🇧 | 🇫🇷"). When the flags don't fit on that line (largest text sizes, many languages), a menu "🇫🇷 French"
goes under the heading instead. VoiceOver reads each segment as the language's name ("French").

**Why:** under the heading, the picker took a row of its own and pushed the books and Start Session down, on a page
where most games show no picker at all. Flags are enough for the usual two languages; a visible one-tap switch was
preferred to a menu (owner compared four renders: today's row, flags on the heading line, a flag-only menu and a
flag + name menu).

**Replaces:** the "language picker under New Session (segments '🇬🇧 English | 🇫🇷 French')" part of
[A game is played in one language](2026-12-01-game-language-per-book.md). The rest of that decision is unchanged.
