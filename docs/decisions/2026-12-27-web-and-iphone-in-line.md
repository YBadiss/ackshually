# The web and the iPhone app share one design

**Decision** (27 December 2026): one design for both, with the differences written down.

- **One page per screen.** Each `docs/spec/screens/sN.html` shows the iPhone and, under "On the web", the phone and
  computer pages with what differs and why.
- **One file for the look.** `design/tokens.json` holds the colours, corners, spacing and quote outline.
  `node design/generate.mjs` writes the iPhone's `DesignTokens.swift`, the web's `tokens.css` and the table in §3.
  Text and status colours the iPhone takes from the system have web values there.
- **One set of words.** The web takes its text from the app's String Catalog, from its first real screen.
- **A check on every change** (`Design` workflow, seconds): the generated files match, and every screen says how it is on the web.
- **A change to a screen on one side says whether the other follows**, in the spec page and the PR.

**The web's designs:** the answer beside the rulebook on a computer, the iPhone's sheet and cards on a phone, My Games as
covers with the ongoing session on top, and the logo on My Games, sign in and the empty library.

**No microphone on the web for now.** Questions are typed. The iPhone keeps its own. *Superseded by
[2027-01-01-game-night-on-the-web](2027-01-01-game-night-on-the-web.md).*

**The first web version is small:** sign in, My Games, adding a PDF from files, asking, past sessions. Web search, adding by
link, invites and admin stay on the iPhone until someone misses them. (Since then: both are on the web, and [admin only there](2026-12-28-admin-on-the-web.md).)

**The iPhone's My Games stays a list for now.** Covers wait until the web version is out: a grid has no rows to swipe, so
Delete would move to the long-press menu.

**Why:** two clients built by hand drift apart: a colour here, a word there. Sharing the code isn't possible (SwiftUI and
HTML), so they share the values, the words and the page that describes them.
