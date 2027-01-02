# Admin: spend per device and the daily caps, from the app

**`ADMIN_SUBJECTS` superseded by** [2027-01-02-app-attest-off-the-server](2027-01-02-app-attest-off-the-server.md): admins are accounts.

**Superseded in part by [Admin on the web](2026-12-28-admin-on-the-web.md):** the routes and caps stand; the app's Admin section is gone.

**Decision:**
- The server has admins, separate from developers: `ADMIN_SUBJECTS` (env, comma-separated **exact** subjects, e.g.
  `device:28321e727978`; no prefixes, and no `dev:` subject can be one, so a developer token never becomes an admin).
  Every session exchange and `GET /v1/me` say `admin: true|false`.
- Two admin-only routes (403 `permission_error` for every other session):
  - `GET /v1/admin/usage`: per subject, spend and request count today (UTC) and over the last 7 days, its effective
    daily cap and whether it's its own, first/last seen, platform, label; plus today's total against the total cap,
    the default per-device cap and the developer tokens' cap.
  - `PUT /v1/admin/caps`: `{defaultCapUSD?, totalCapUSD?, subjects?: [{subject, dailyCapUSD?, label?}]}`; a number
    sets, `null` clears (back to the env value), a missing key leaves it. $0–$100, labels ≤ 60 characters, all or
    nothing. Each change is logged (process log and `engine_events`, event `admin_change`, with who made it and the
    old and new values). Answers the new usage.
- Overrides and labels live in the database (`cap_settings`, `subject_settings`); the env values
  (`DAILY_LIMIT_USD_PER_CLIENT`, `DAILY_LIMIT_USD_PER_DEV`, `DAILY_LIMIT_USD_TOTAL`) stay the defaults. The daily cap
  check reads them on each request: a subject's own cap, else (`dev:`) the developer cap, else the default; the
  server's own work (`server:index`) has no per-subject cap but counts in the total. The 429 keeps its shape (no
  `retry-after`).
- In the app, Settings shows an **Admin** section, right after Appearance, only when the last session said
  `admin: true` (Debug build or not: the server refuses anyone else). Today's total against the total cap, the
  default per-device cap, then each subject: label (or id), today's spend against its cap with a bar, the last 7 days.
  Tapping one opens its editor (label and daily cap, or Use Default). Pull to refresh.

**Why:** The owner hit the $5 cap on their own phone and had to edit the env file on the droplet and restart to
change it. Admins are a separate list because developer status is broad (`dev:*`) and grants nothing, while this
grants control over spend; a leaked developer token must not reach it. Caps in the database (not the env file) can
change without a restart; env stays the safe default if the table is ever emptied.

**Replaces:** changing caps by editing `/home/deploy/secrets/ackshually-server.env` and restarting (still works for
the defaults), and reading spend with `sqlite3` on the droplet. Nothing is superseded.
