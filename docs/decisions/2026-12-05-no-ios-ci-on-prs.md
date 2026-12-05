# No iOS CI on branches or PRs

**Date:** 2026-12-05

**Decision:** The `iOS` workflow (Core + `Unit` plan, console check) runs only by hand (`workflow_dispatch`). It no longer runs on pushes to branches or on PRs, and nothing waits on it to merge. `Build cache`, which only warmed PR builds, is removed. Branches keep the fast Linux checks (`Engine`, `Server` › Check, ~1 min), which don't block anyone. Merging to `main` still uploads to TestFlight and deploys the server (its Check job runs before the deploy).

**Why:** the iOS runs were slow, cost Mac-minutes, and hung or queued behind each other (on 2026-12-05 a Unit run hung 40 min before starting a test and held two urgent PRs, which the owner then merged without it). They weren't catching enough to be worth blocking merges.

**What replaces it:** agents run the tests they touched locally on their own simulator, plus the console check (Smoke) when `App/` changed and `swift test` when Core changed (CLAUDE.md). The full run stays available by hand for wide or risky changes.

**Replaces:** "every push to a branch runs `iOS`; a PR merges only when its checks are green" (docs/m2-notes.md › CI, 2026-11-28).
