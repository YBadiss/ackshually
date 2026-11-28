# Spec split into files

**Decision:** One page per spec section (`docs/spec/`), one page and one mockup file per screen (`docs/spec/screens/sN.html`, `docs/design/screens/sN.js`), one file per decision (`docs/decisions/`). Open items merge with git's union driver. `docs/spec.html` redirects.

**Why:** Almost every parallel PR conflicted on the decision log's appended rows and on the single `screens.js`.

**Replaces:** the single `docs/spec.html` with its §7 table.
