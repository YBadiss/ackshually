# Session tokens for every client

**Decision:** Every API route accepts only a short-lived session token (subject, platform, expiry) from one middleware. Exchange endpoints turn a proof into one: App Attest (`/v1/auth/challenge`, `/v1/auth/apple`), a developer token (`/v1/auth/dev`), later Play Integrity or a sign-in. Verified with `node:crypto`, no dependency; at most 50 new devices a day.

**Why:** Several frontends are coming, and routes must not care which one calls. A bundled token is extractable, so a public build must not carry one.

**Status:** server built (#88); the app's attest and exchange are in progress (#7).
