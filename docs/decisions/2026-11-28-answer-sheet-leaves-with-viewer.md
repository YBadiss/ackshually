# The answer sheet leaves with the viewer

**Decision:** A popped viewer hides its whole sheet at once (the system's glass too, not only the content: owner, 2026-12-28); UIKit removes the sheet when the pop ends.

**Why:** #69: the sheet stayed up for seconds after going back. Presenting it from the root made the navigation stack update twice per frame.
