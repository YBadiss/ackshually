# The answer engine runs on the server

**Decision:** `Engine/` (TypeScript, PDFium) runs on the server. The app uploads each rulebook once by sha256, asks by reference, and gets the answer with each quote's highlight in one stream. No own-API-key mode in the app; tests that need a server run one locally. Rulebooks stay in server memory only.

**Why:** One engine for every client. Compared with Core on the same inputs: byte-identical requests, same accuracy, highlights 99% vs 88% spotlit live.

**Replaces:** the pass-through of [2026-11-21-llm-calls-through-server](2026-11-21-llm-calls-through-server.md) for answers, and the own-API-key option of [2026-11-22-bundled-app-token](2026-11-22-bundled-app-token.md).
