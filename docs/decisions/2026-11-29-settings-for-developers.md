# Settings: Appearance for everyone, the rest for developers

**Superseded by** [simpler settings](2026-12-26-simpler-settings.md).

**Decision:**
- The server says who is a developer. `DEVELOPER_SUBJECTS` (env, comma-separated: exact subjects like
  `device:28321e727978`, or prefixes ending in `*` like `dev:*`; empty = nobody) sets `developer: true|false` on
  every session exchange (`/v1/auth/apple`, `/v1/auth/dev`) and on `GET /v1/me` (`{subject, developer, expiresAt}`).
  It grants nothing on the server.
- In the app, Settings has one section for everyone, **Appearance** (System / Light / Dark, segmented, default
  System, applied app-wide with `preferredColorScheme`). Everything that existed before (route status, Demo Answers,
  Developer, Answer Engine) shows only in Debug builds or when the session says `developer: true`. The flag from each
  exchange is kept in the app's settings, so Settings has its shape at launch; Release builds get a session at
  launch to bring it up to date.
- The Settings button shows only when the visible set of settings isn't empty (always, today, because of Appearance).
- Demo Answers is a developer setting; non-developers always get real answers.
- The version line stays at the bottom of Settings for everyone (it's what the owner and testers quote in reports).

**Why:** The owner wants the developer tools off for testers and other users without a separate build, and one place
that decides it for every frontend (the web app later). A hard-coded device in the app would need a new build per
device and couldn't be changed from the server.

**Replaces:** Settings showing every section to everyone (it had no spec page; now S16). Nothing is superseded.
