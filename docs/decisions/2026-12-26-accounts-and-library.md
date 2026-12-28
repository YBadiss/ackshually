# Accounts, and a library kept on the server

**Decision** (#141, all points settled by the owner on 26 December 2026):
- Everyone signs in, on the iPhone too. Invite only, with a 6-digit code sent by email: no password, no Apple or Google.
- Games, sessions, questions, answers and ratings are kept in PlanetScale Postgres; PDFs there too, one copy per
  book, which accounts refer to ([decision](2026-12-26-pdfs-in-postgres.md); first planned in DigitalOcean Spaces).
- Deleting only hides, with no time limit. Deleting the account is the exception: it erases everything.
- Order: accounts, then iPhone sync, then the web (Remix 3, after a trial).

**Built so far, on the server (off until `DATABASE_URL` is set):** sign-in, invites, account deletion and the library's
sync routes, accounts' books, the server saving answers itself, and daily backups to the droplet. The iPhone app signs in
([decision](2026-12-26-sign-in-first.md)) and syncs ([decision](2026-12-26-library-sync.md)).

**Choices made while building:**
- A code is checked together with a random id that only the device asking for it has. Someone else asking for codes
  can't break or guess yours, and a copy of the table can't be used to find codes. (Superseded by
  [recent codes](2026-12-28-recent-codes.md): any recent code sent to the same address works.)
- A device sends only the fields that changed. Opening a game on one phone can't undo its new name from another.
- An item the server can't save is refused by name and the others are saved, so one bad item never blocks a device.
- An answer that will be saved finishes even if the app or tab is gone. So a stop is said explicitly
  (`/v1/answer/stop`): a closed connection alone can't tell a stop from a lost network.
- Backups are the server's own export with its own restore, tested together: `pg_dump` has to be as new as the
  database (Postgres 19), and Ubuntu's isn't.
- A device's long-lived token isn't replaced at each use: a lost reply would sign the device out. It can be revoked.

**Why:** the library exists only on each device, so losing the phone or deleting the app loses it.

**Replaces:** "Sign in with Apple / Google" as the planned sign-in for the web (`2026-11-28-session-tokens.md`, which
otherwise stands).
