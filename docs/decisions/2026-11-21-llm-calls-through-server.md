# LLM calls go through our server

**Decision:** A small server (`Server/`, on the existing droplet) holds the API key. First built as a checked pass-through of Core's request.

**Why:** Keeps the key off the phone ahead of a release.

**Superseded in part by:** [2026-11-28-answer-engine-on-server](2026-11-28-answer-engine-on-server.md): the server now runs the answer engine; the pass-through remains for rulebook sorting only.
