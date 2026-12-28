# CI on GitHub Actions; TestFlight on every merge

**Decision:** Every branch push touching the app or Core runs Core's tests, the `Unit` plan and the console check (Smoke); PRs merge only on green. Agents run only the tests for what they touched locally. Every merge to `main` uploads a Release build to TestFlight (build number = run number) and refreshes the compilation cache.

**Why:** Several agents testing at once saturated the Mac, agents merged on local runs, and the phone only updated while the Mac ran `deploy-phone.sh`. The runner's `log show` can't decode system messages, so CI reads the console the app writes itself.

**Changed by:** [2026-11-28-ci-namespace-runners](2026-11-28-ci-namespace-runners.md), [2026-11-28-testflight-cloud-signing](2026-11-28-testflight-cloud-signing.md), [2026-12-28-testflight-only-for-the-app](2026-12-28-testflight-only-for-the-app.md) (no longer every merge).
