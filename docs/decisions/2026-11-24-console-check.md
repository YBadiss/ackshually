# App PRs pass a console check

**Decision:** `App/TestPlans/console-check.sh` runs Smoke and fails on any app log line (errors, faults, view-bug messages) not in a checked-in ignore list with reasons. A console message the owner reports is a bug: a failing check first, then the fix.

**Why:** The owner kept seeing console errors no agent noticed, because tests never read the log.
