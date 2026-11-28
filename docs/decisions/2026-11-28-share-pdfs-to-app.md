# Share PDFs to the app

**Decision:** The app declares PDF as a document type (`LSHandlerRank: Alternate`) and takes shared files in `onOpenURL`, no Share Extension. They go into the same review sheet as ＋, presented from a window of its own above the app's.

**Why:** #55: share from Safari, Mail, Files, AirDrop, Messages. Open-in needs no extension target; a separate window keeps the user's place mid-answer.
