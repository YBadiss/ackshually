# OCR on scanned rulebooks (#56)

Question: can scanned rulebooks (no text layer) work like text PDFs, with OCR on the server? And which OCR engine?

Setup (`cd Engine && npm run engine -- ocr-eval`, offline, no API calls): Azul and Power Grid rasterised from
`assets/rulebooks/` into pictures of their pages, in two variants: a clean 200 dpi grey scan, and a rough one
(100 dpi, ±40 grey-level noise). The server's pipeline then runs: detection → OCR of the flagged pages at 300 dpi
→ words written back as an invisible text layer (PDFium). The scanned PDFs stay in the git-ignored
`evals/out/scanned/`. Full table and per-page times: [report.md](report.md).

| Variant | OCR | Words recall / precision | Per page | Quotes spotlit | Same place as the text PDF | Page selection |
|---|---|---|---|---|---|---|
| Azul, text PDF | — | — | — | 80/80 | — | 7/7 |
| Azul, clean scan | tesseract.js | 94% / 99% | 3.9 s | **80/80** | 78 | 7/7 |
| Azul, clean scan | native tesseract | 94% / 99% | 3.0 s | 79/80 | 74 | 7/7 |
| Azul, rough | tesseract.js | 91% / 97% | 2.7 s | 78/80 | 75 | 7/7 |
| Power Grid, text PDF | — | — | — | 120/121 | — | 6/7 |
| Power Grid, clean scan | tesseract.js | 97% / 99% | 4.0 s | **121/121** | 119 | 7/7 |
| Power Grid, clean scan | native tesseract | 97% / 99% | 3.1 s | 121/121 | 119 | 7/7 |
| Power Grid, rough | tesseract.js | 78% / 90% | 3.9 s | 109/121 | 89 | 6/7 |

Quotes: every quote the model wrote for these games in the kept runs, plus the matcher regression set (80 and 121
distinct). "Same place": the outline's bounding box overlaps the text PDF's (IoU > 0.5). The spotlit quotes that
aren't in the same place were not checked by eye.

## Decision

- **OCR engine: Tesseract via tesseract.js** (WebAssembly, Apache 2.0 model, MIT wrapper). Same accuracy as the
  native binary here, ~1.3× slower, and it installs with `npm ci` like PDFium: the droplet's deploy user can't
  `apt-get`. Free; ~4 s a page on one worker on an M-series Mac (a 20-page scan: ~1½ min in the background).
- **Cloud OCR** (Google Vision / Document AI, ~$1.50 per 1,000 pages) was not tried: clean scans already match
  the text PDFs. Rough photos are the weak spot (Power Grid 109/121); worth trying a cloud engine behind the same
  `OcrEngine` interface if real phone photos look like that.
- **Claude vision** gives no word boxes, so it can't place highlights; not needed for page selection either
  (7/7 with OCR).
- Default answers on a scanned book were not re-judged live (no API key in this run). The model gets the same page
  images as before plus the OCR text, so answers can only gain; highlights and page selection are what OCR
  changes, and those are measured above.

## Detection on the real (text) rulebooks

No false alarms on body pages. Flagged pages are covers and full-page illustrations (Azul p.1, Power Grid p.1
and p.11, Root's covers and character art); OCR on them finds little or nothing and costs a few seconds once.
