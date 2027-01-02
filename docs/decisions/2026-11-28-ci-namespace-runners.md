# iOS checks on Namespace runners

**Decision:** The `iOS` workflow runs on the owner's Namespace runners (6 vCPU M4, cache volume); fork PRs stay on GitHub's runners; TestFlight and the cache job stay on GitHub.

**Why:** Each job ~3× faster (Core + Unit ~2¾ min vs ~8; Smoke ~3¾ vs ~12½). Numbers: `docs/app-notes.md` › CI.
