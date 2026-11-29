# Scan Pages: the system scanner, a plain image PDF, OCR on the server

**Decision:** ＋ (My Games, a game page's Add tile) is a menu: Choose Files, Scan Pages. Scan Pages presents
VisionKit's document scanner full screen; on Save the pages become one PDF with PDFKit (612 pt wide, each page at its
image's aspect, JPEG 0.7), titled "Scan 28 Nov", uploaded at once so the server OCRs it while the user reviews, and
opened in the S14 review like a picked file. No OCR on the phone. `NSCameraUsageDescription` added.

**Why:** #56 part B. The scanner is the one people know from Notes and Files (edges, perspective, retake, reorder).
OCR stays where every scanned PDF is read (decision 2026-11-28 OCR on the server), so a scan and a scanned PDF from
elsewhere take the same path.

**Replaces:** "Scan (#56) later" in S14's ways in.

*Upload timing extended to every import by [2026-11-29 OCR at import](2026-11-29-ocr-at-import.md).*
