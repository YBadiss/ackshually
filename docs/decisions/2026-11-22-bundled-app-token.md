# The app answers through the server with a bundled app token

**Decision:** An app token built into the app (git-ignored `App/Config/Secrets.xcconfig`); Settings shows the route; Settings → Developer holds a token override.

**Why:** Users must not have to enter anything. Extractable from the binary, which is acceptable for our devices and TestFlight.

**Changed by:** [2026-11-28-answer-engine-on-server](2026-11-28-answer-engine-on-server.md) (the "own Anthropic API key" option is gone). To be replaced by [2026-11-28-session-tokens](2026-11-28-session-tokens.md) (#7).

**Superseded by:** [2026-11-29-no-long-lived-token](2026-11-29-no-long-lived-token.md): shipped builds carry no token; Debug keeps a developer token for the simulator.
