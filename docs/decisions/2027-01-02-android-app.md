# A native Android app, with our own rulebook viewer

**Decision (owner, 2027-01-01):** the Android app is native, in Kotlin and Jetpack Compose, in `Android/`. Android 12 and later, app ID
`app.ackshually.viewer`. It follows the iPhone and the web: Talk and Rules, the same names, colours and texts.

**Why native:** the microphone, rulebooks without internet, scanning pages and receiving a PDF from another app. The website already
covers the rest in a browser.

**What is shared, and how:**
- The server does the heavy work (answers, where quotes are, sorting, speech), so no code is shared with the iPhone.
- Colours and sizes come from `design/tokens.json`, texts from the iPhone's catalog, both generated and checked on CI.

**Our own rulebook viewer (2027-01-02), not Google's `androidx.pdf`.** Google's worked in the trial, but:
- a game's rulebooks are one long document, pages counted through all of them, and Google's opens one PDF;
- pages stayed blank for 1.5 s or more after a fast scroll, in a book with heavy pages;
- it is experimental, and Android 12 phones need an update from Google Play to run it.

Ours shows the server's small picture of a page first, then the sharp page drawn by Android's `PdfRenderer`, then the part on screen when
zoomed in. No text selection or search in the pages yet.

**Speech** goes through the server's routes (`/v1/hearing`, `/v1/speech`), as on the web: in the trial, giving Android's dictation the
game's words made no useful difference.
