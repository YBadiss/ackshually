# OCR on the server, written into the PDF as an invisible text layer

**Decision:** When a book is uploaded, the server checks each page (no text, too few letters for the ink, or
mis-mapped glyphs) and OCRs those pages with **Tesseract (tesseract.js, WebAssembly)** at 300 dpi, in the background,
one book at a time, the one on screen first. The words are written back with PDFium as invisible text (render mode
3), each word stretched to its box, in a copy that replaces the upload under the same id. The app shows the progress
("Reading scanned pages 3/8"), keeps the copy, and forgets a removed book on the server. Asking before OCR finishes
answers at once: highlights on pages not read yet show the whole page, with a note.

**Why:** Owner (#56): build OCR once for every client, not per platform. A text layer means page selection, the
document the model reads, highlight placement and PDFKit search all work with no second code path; a sidecar of
words would need its own protocol and a matcher input. Scanned Azul / Power Grid
(`evals/results/2026-11-28-ocr-scanned`): quotes spotlit 80/80 and 121/121 on clean 200 dpi scans (text PDFs: 80/80,
120/121), page selection 7/7, ~4 s a page, $0. tesseract.js over the native binary: same accuracy, ~1.3× slower,
but it installs with `npm ci` (the deploy user can't apt-get). A cloud OCR (~$1.50 per 1,000 pages) wasn't needed at
this accuracy; rough 100 dpi photos are the weak spot (109/121). Answering at once rather than waiting: the model
sees the page images anyway, and a 20-page scan takes ~1½ minutes.

**Replaces:** "Vision OCR on the device" (spec §4, M3 plan).
