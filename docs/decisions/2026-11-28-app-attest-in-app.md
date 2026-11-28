# App Attest in the app, with a rollout fallback

**Decision:** On a device the app attests with App Attest and exchanges it for a session; elsewhere (the simulator) it exchanges its developer token. Providers ask Core's `SessionAuthenticator` for a session and refresh it on a 401. During the rollout the bundled token stays in TestFlight builds as App Attest's fallback, and Settings shows which one answers. App Attest entitlement: development for Debug, production for Release (TestFlight runs in production regardless).

**Why:** The owner's phone must never lose the ability to ask, and only a TestFlight build on a real phone shows whether attestation works there.

**Status:** built (#7). Next: the owner confirms "App Attest · device:…" in Settings on a TestFlight build; then TestFlight stops bundling the token, the server's direct-token path goes, and that token is revoked.
