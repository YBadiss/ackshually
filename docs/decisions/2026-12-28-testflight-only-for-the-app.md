# A TestFlight build only when the app changes

**Date:** 2026-12-28

**Decision:** A merge to `main` makes a TestFlight build only when it changes what goes into the app: `App/Sources`, `App/Config/Base.xcconfig`, `App/project.yml`, `App/bootstrap.sh`, `Core/Sources`, `Core/Package.swift`, the `TestFlight` workflow itself or the Xcode setup it uses. Tests, test plans and Markdown don't count. Starting it by hand still works. In the same way, merges that change only tests or Markdown no longer redeploy the server or the web version.

**Why:** the workflow listed the folders to ignore, so each new one (`Web/`, `design/`) made builds identical to the last. A list of what the app uses can't go wrong that way. `design/tokens.json` isn't on it: the app reads it only through the generated `DesignTokens.swift`, which is.

**To know:** if a run fails, re-run it; the next merge may not make a build. If the app starts using a file from another folder, add it to `paths:` in `testflight.yml`.

**Replaces:** "every merge to `main` uploads a build" ([2026-11-28](2026-11-28-ci-and-testflight.md)).
