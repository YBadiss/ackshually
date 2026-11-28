# Screens tested in-process

**Decision:** Layout assertions on views hosted at fixed sizes, frames read by accessibility identifier; XCUITest keeps only what needs the running app, run serially on one simulator.

**Why:** 28 UI tests each launched the app; `Full` booted 3 simulator clones and pinned the CPU for ~10 min, mostly to check margins.

**Changed by:** [2026-11-28-no-snapshot-tests](2026-11-28-no-snapshot-tests.md) (the snapshot images that came with this are gone).
