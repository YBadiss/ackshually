# My Games loads its index off the main thread

**Decision:** Read the library index after the first frame, off the main thread.

**Why:** The first launch from Xcode sat on the launch screen: the debugger's main-thread I/O checks cost ~1 s per file call.
