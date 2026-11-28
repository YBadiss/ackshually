# Modular viewer, injected dependencies, generated project

**Decision:** `ViewerModel` coordinates `AnswerSession`, `CardNavigator`, `HighlightStore` and `PDFFocusModel`; outside services are injected (`AppDependencies`); answer logic is unit-tested with a scripted provider; the Xcode project is generated from `App/project.yml`.

**Why:** One model read globals, so behaviour could only be checked by slow, flaky UI tests; parallel PRs kept conflicting on `project.pbxproj`.
