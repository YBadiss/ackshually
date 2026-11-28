# Session tokens for every client

**Decision:** Every API route accepts only a short-lived session token (subject, platform, expiry) from one middleware. Exchange endpoints turn a proof into one: App Attest (`/v1/auth/challenge`, `/v1/auth/apple`), a developer token (`/v1/auth/dev`), later a user sign-in for a web app. The token is opaque (256 random bits, stored hashed), not a JWT. Verified with `node:crypto`, no dependency; at most 50 new devices a day.

**Why:** Other frontends may come (a web app), and routes must not care which one calls. A bundled token is extractable, so a public build must not carry one. One server needs no self-verifying tokens, and a stored token can be revoked at once.

**Status:** server built (#88); the app attests and exchanges (#7). Rollout: see [App Attest in the app](2026-11-28-app-attest-in-app.md).
