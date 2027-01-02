# App notes: running, testing, releasing

Rules and "which tests when" are in `CLAUDE.md`. This is the background.

## Run it

```sh
App/bootstrap.sh               # generates the git-ignored Ackshually.xcodeproj; again after pulls
open App/Ackshually.xcodeproj  # scheme "Ackshually"
```

- **Without signing in:** put a developer token after `ACKSHUALLY_DEV_TOKEN =` in `App/Config/Secrets.xcconfig` (Debug builds only), or
  use `-sample YES -demo YES` for a made-up rulebook with scripted answers. All launch arguments: `App/Sources/App/LaunchOptions.swift`.
- **On a phone:** the microphone needs a real one; the simulator has no live input.

## Console check

`App/TestPlans/console-check.sh <udid>` runs Smoke, then fails on any error in the app's console that isn't in
`console-allowlist.txt`. It exists because tests never read the log: the owner kept seeing errors no agent noticed.

- **Each ignored line was checked not to be ours:** a bare app, a system process or the owner's own log shows it too.
- **On GitHub's and Namespace's Macs** `log show` can't decode system messages, so there the app writes its own console to a file
  (`CONSOLE_CHECK_SOURCE=app`).
- **Two bugs it was built on:** PDFKit's document must not be swapped during a SwiftUI update (`PDFViewer` does it on the next turn), and
  a sheet's height must be whole points, or SwiftUI sees a new one each time.

## Tests in-process

`HostedView` (`App/Tests/Layout`) puts a view in a window of a fixed size and reads where its elements are, by accessibility
identifier, like a UI test but in milliseconds. It turns on the accessibility automation flag, because SwiftUI only builds that tree for
an assistive client. No snapshot tests ([decision](decisions/2026-11-28-no-snapshot-tests.md)).

## CI

- **Branches and PRs** run only the fast Linux checks ([decision](decisions/2026-12-05-no-ios-ci-on-prs.md)). The `iOS` workflow runs by
  hand, on the owner's Namespace Macs ([decision](decisions/2026-11-28-ci-namespace-runners.md)): about 4 minutes, against 13 on GitHub's.
- **What made it slow:** a new simulator's first boot (2½ to 4 minutes), and booting while building. So it builds first. Xcode's compilation cache
  is keyed on contents, so it survives a fresh checkout; a DerivedData cache doesn't.
- **One compilation cache for all worktrees** on the Mac: `~/Library/Developer/Xcode/CompilationCache.noindex/ackshually`. It has no limit:
  delete it if it grows too big.

## TestFlight

- A merge that changes the app builds it, signs it with Apple's cloud certificate and uploads it
  ([decision](decisions/2026-11-28-testflight-cloud-signing.md)). The build number is the workflow's run number, "What to Test" the PR's title.
- Settings ends with the version, build, commit and day.

## Straight to a phone

`App/deploy-phone.sh <udid>` builds `origin/main` in its own worktree (`~/.t3/deploy/ackshually-phone`) and installs it on a paired iPhone. It needs
`DEVELOPMENT_TEAM` in `Secrets.xcconfig`, and the phone in Developer Mode. A launchd agent on the owner's Mac can run it every few minutes
(`~/Library/LaunchAgents/xyz.badyass.ackshually.deploy-phone.plist`); the log is next to the worktree.
