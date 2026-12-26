# App Attest in the app, with a rollout fallback

**Superseded by** [2026-12-26-sign-in-first](2026-12-26-sign-in-first.md).

**Decision:** On a device the app attests with App Attest and exchanges it for a session; elsewhere (the simulator) it exchanges its developer token. Providers ask Core's `SessionAuthenticator` for a session and refresh it on a 401. During the rollout the bundled token stays in TestFlight builds as App Attest's fallback, and Settings shows which one answers. App Attest entitlement: development for Debug, production for Release (TestFlight runs in production regardless).

**Why:** The owner's phone must never lose the ability to ask, and only a TestFlight build on a real phone shows whether attestation works there.

**Status:** built (#90); the owner's TestFlight build attested (device:28321e727978, 2026-11-29), so the fallback was removed.

**Changed by:** [2026-11-29-no-long-lived-token](2026-11-29-no-long-lived-token.md): the rollout fallback is gone; Release builds carry no token.
