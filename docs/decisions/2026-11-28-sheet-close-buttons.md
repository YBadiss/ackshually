# How sheets close

**Partly superseded by [Icons over text buttons](2026-12-01-icons-over-text.md):** commit is now always ✓ (`role: .confirm`), never a named action.

**Decision:** ✕ (`role: .close`) where nothing is committed (Settings, Answer Details, a session's Questions). ✓ or a named action only to commit (Add, with Cancel, in S14).

**Why:** #34: three ways to close in one app. HIG › Sheets, Toolbars.
