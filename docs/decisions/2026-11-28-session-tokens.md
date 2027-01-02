# Session tokens for every client

**App Attest part superseded by** [2027-01-02-app-attest-off-the-server](2027-01-02-app-attest-off-the-server.md).

**Decision:** Every API route accepts only a short-lived session token (subject, platform, expiry) from one middleware. Exchange endpoints turn a proof into one: App Attest (`/v1/auth/challenge`, `/v1/auth/apple`), a developer token (`/v1/auth/dev`), later a user sign-in for a web app. The token is opaque (256 random bits, stored hashed), not a JWT. Verified with `node:crypto`, no dependency; at most 50 new devices a day.

**Why:** Other frontends may come (a web app), and routes must not care which one calls. A bundled token is extractable, so a public build must not carry one. One server needs no self-verifying tokens, and a stored token can be revoked at once.

**Status:** done (#88, #90; the direct-token path removed 2026-11-29, see [No long-lived token](2026-11-29-no-long-lived-token.md)).
