# The answer sheet leaves with the viewer

**Decision:** A popped viewer hides its sheet's content at once; UIKit removes the sheet when the pop ends.

**Why:** #69: the sheet stayed up for seconds after going back. Presenting it from the root made the navigation stack update twice per frame.
