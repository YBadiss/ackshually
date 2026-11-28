# No snapshot tests

**Decision:** Snapshot tests are removed. Looks are checked in the `#Preview`s and on the owner's device; layout assertions stay.

**Why:** Screens change on purpose in most PRs; references matched one simulator model (#63), the tolerance let changes through (#64), relative dates changed with the weekday (#65).
