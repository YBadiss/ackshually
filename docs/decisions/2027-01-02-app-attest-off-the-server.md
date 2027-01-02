# App Attest goes from the server

**Decision** (#143): the server has two ways in: an account (`user:…`), or a developer token (`dev:…`, for the simulator
and local tools, off in production). App Attest and everything only it used are removed: `/v1/auth/challenge`,
`/v1/auth/apple`, `npm run devices`, the `APP_ATTEST_*` and `MAX_NEW_DEVICES_PER_DAY` settings.

- `ADMIN_SUBJECTS` goes too: it made a device an admin. Admins are the accounts in `ADMIN_EMAILS`.
- `DEVELOPER_SUBJECTS` stays: it can name an account, or `dev:*`.
- Past spend stays in the request log as `device:…`. Leaving the admins out of the spend page leaves it out too, because
  only the owner used the app then.
- Nothing is deleted from the database. The `devices` table is no longer read or created.

**Why:** everyone signs in since [26 December](2026-12-26-sign-in-first.md). The last App Attest request in production was
that morning, so no installed app still needs it.

**Replaces:** App Attest in [Session tokens](2026-11-28-session-tokens.md) and
[No long-lived token](2026-11-29-no-long-lived-token.md), and `ADMIN_SUBJECTS` in
[Admin usage and caps](2026-12-05-admin-usage-and-caps.md).
