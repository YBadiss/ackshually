# Settings keeps only what someone sets

**Admin superseded by [Admin on the web](2026-12-28-admin-on-the-web.md):** it's no longer in the app.

**Decision** (26 December 2026): Settings has Appearance and Account (with Invite People) for everyone, and Admin (spend
and daily caps) for an admin. The developer sections are gone from the app people install.

- **Removed:** Demo Answers (`-demo YES` still works in Debug builds, for tests), Answer Engine (fixed text), Voice Engine
  (dictation keeps its order: dictation with the game's terms, the speech model, the legacy recognizer), and Remove All
  Games (with sync, it would delete them from the account too).
- **Debug builds only:** which service answers, and the token override.
- The app no longer uses the server's `developer` flag. It goes from the server with App Attest.
- **Admin speaks of people:** caps are per person, and a row shows the label, else the account's email.

**Why:** the owner found too many settings. These were for choosing how the app works, and that is chosen.

**Replaces:** [Settings for developers](2026-11-29-settings-for-developers.md).
