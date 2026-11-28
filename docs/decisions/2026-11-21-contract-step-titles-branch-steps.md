# Answer contract: step titles and branch steps

**Decision:** Add `steps[].title` and `branches[].steps`, required in the schema and optional when decoding.

**Why:** Cards need a caption, and a branch needs its own evidence for its cards (S9). Costs a few dozen tokens per branch before step 1.
