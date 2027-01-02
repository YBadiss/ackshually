<img src="docs/logo.png" width="96" height="96" alt="ackshually app icon: a meeple with glasses">

# ackshually

Settle a board-game rules dispute mid-game: ask about the rulebook PDF, get the ruling at once, and swipe through the highlighted evidence. iOS app (SwiftUI) powered by Claude.

**Start here:** open [docs/spec/index.html](docs/spec/index.html) in a browser (product spec with live screen mockups; works from disk).

## Repo map

| Path | What |
|---|---|
| `docs/spec/` | Product spec, one page per section: product, screens S1–S14 (one page each), style, answer contract, architecture, milestones, open items |
| `docs/decisions/` | Decision log, one file per decision (`YYYY-MM-DD-slug.md`) |
| [Architecture whiteboard](https://claude.ai/artifact/Wv4rbfpuJmvZqPFjT8nyA1) | Living diagram of modules and dependencies (private Claude whiteboard) |
| `docs/design/` | `screens/sN.js` (one mockup per screen, helpers in `screens/base.js`) + `screens.css`, used by the spec; `explorations/` = superseded design work |
| `docs/keys.md` | Every key we use: where it comes from, what uses it, how to replace it |
| `docs/m1-report.md` | M1 assumption check: results and recommendation |
| `docs/m2-notes.md` | M2 iOS viewer: how to run, what was verified, component map, proposed spec changes |
| `docs/original/` | The original concept and test-plan notes |
| `App/` | SwiftUI app on Core; the Xcode project is generated from `project.yml` (`App/bootstrap.sh`, XcodeGen); see [docs/m2-notes.md](docs/m2-notes.md) |
| `Core/` | Swift package, no UI: answer contract, library and sessions, server provider (the app's), rulebook sorter, on-device quote matcher |
| `Engine/` | The answer engine in TypeScript on PDFium, run by `Server/` (upload a rulebook once, then answers + highlights in one stream). Compared with Core in [evals/results/2026-11-28-engine-ts-vs-swift](evals/results/2026-11-28-engine-ts-vs-swift/README.md); see [Engine/README.md](Engine/README.md) |
| `Server/` | Node 24 service that holds the API key, issues session tokens and runs `Engine/` for every client; see [Server/README.md](Server/README.md) |
| `evals/` | Question sets for the answer engine (run by `Engine/`), the `bench` CLI (judge, report, sorter and matcher sets); `results/` = kept runs with an index |
| `assets/rulebooks/` | Rulebook PDFs (git-ignored, bring your own) |

## Common commands

```sh
cd Core && swift test                                  # unit tests
cd Engine && npm run engine -- run --game azul          # run the eval set (needs ANTHROPIC_API_KEY)
cd evals && swift run bench judge out/<that run>       # grade it (LLM judge) and write report.md
cd Server && npm test                                  # server tests (fake upstream, no key)
cd Engine && npm test                                  # TypeScript engine tests (fixture rulebook, no key)
App/bootstrap.sh                                       # generate the Xcode project (brew install xcodegen); again after pulls
open App/Ackshually.xcodeproj                          # iOS app (no key → demo answers; `-seedSample YES` adds the sample game)
xcodebuild test -project App/Ackshually.xcodeproj -scheme Ackshually -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -testPlan Unit
                                                       # test plans: Unit (unit, layout, snapshots), Smoke, Full (see CLAUDE.md)
```
