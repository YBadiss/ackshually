# Wide layouts use our own answer column

**Decision:** iPad, Mac and phone landscape all use our trailing answer column; no system `.inspector`. `Theme` is `Equatable`.

**Why:** On iPhone `.inspector` falls back to a sheet beside the answer sheet, and the viewer's first layout never finished (100% CPU, observation loop).

**Replaces:** [2026-11-21-wide-screens-inspector](2026-11-21-wide-screens-inspector.md).
