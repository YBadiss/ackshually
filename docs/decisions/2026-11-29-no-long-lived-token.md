# No long-lived token in shipped builds

**App Attest part superseded by** [2027-01-02-app-attest-off-the-server](2027-01-02-app-attest-off-the-server.md).

**Decision:** The API routes accept only session tokens; a token sent directly is refused. The long-lived app token that TestFlight builds carried is gone: the TestFlight workflow no longer injects `ACKSHUALLY_APP_TOKEN`, Release builds read no token, and the server no longer reads `APP_TOKENS`. The developer exchange (`/v1/auth/dev`) stays for the simulator and local tools, gated: tokens only from `DEV_TOKENS` (empty in production, so it's off there), each `dev:<name>` subject with its own $1/day cap (`DAILY_LIMIT_USD_PER_DEV`) and revocable. UI tests and CI use a local stub, not the server.

**Why:** The owner's TestFlight build attested (`device:28321e727978`, production, refreshed by assertion, every request since on its session); the bundled token was the last secret in the binary. The simulator can't attest, so Debug keeps a dev path, which can't be used by anyone without a token the server lists.

**Replaces:** the rollout fallback in [App Attest in the app](2026-11-28-app-attest-in-app.md) and the implicit dev exchange in [Session tokens](2026-11-28-session-tokens.md); [Bundled app token](2026-11-22-bundled-app-token.md) is superseded.
