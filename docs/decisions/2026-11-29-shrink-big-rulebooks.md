# Big rulebooks are shrunk on the server; the size cap goes to 150 MB

*Amended by [2026-12-05 Remove Find Online](2026-12-05-remove-find-online.md): Find Online downloads are gone; uploads are still shrunk.*

**Decision:** The server accepts rulebooks up to 150 MB, uploaded or downloaded by Find Online (`MAX_PDF_MB`,
`FETCH_MAX_MB`; nginx 150M on uploads). One over 20 MB (`SHRINK_ABOVE_MB`) goes through MuPDF's `mutool clean` on
arrival: images above 300 dpi are subsampled to 200 dpi and recompressed as JPEG; fonts and page content are not
touched. The copy is kept only when it is at least 10% smaller and every page reads the same words as the original;
otherwise the original is kept. An upload's copy is kept under the id of the bytes the app sent (like an OCR'd
copy); a Find Online download returns the copy, so the phone stores the small file. Code: `Server/src/shrink.ts`.

**Why:** Owner, 2026-11-29: the iello rulebook of *Le Dilemme du Roi* failed in Find Online with "Too big (over
50 MB)". Publishers' print PDFs are often 50–150 MB, almost all images. The answer engine already sends a PDF over
22 MB as excerpts, so size was never a limit for answers, only a guard on the server's memory. Shrinking makes the
download to the phone, the library and the requests to the model smaller. Raising the cap alone would have let big
files in but kept them big. Shrinking alone wouldn't help: the server has to download the original before it can
shrink it.

Ghostscript (`pdfwrite`) was tried first and rejected. It rewrites fonts and lost ligatures in the text layer
("first" read "rst", "effect" read "eect"), and whole runs of text on some pages, on 4 of the 4 test rulebooks.
With `mutool clean`, every page of 7 rulebooks read the same. On those already web-sized files the saving was only
5–30%; print files are where the saving is.

**Replaces:** the 50 MB Find Online cap (2026-11-29 Find Online, S15) and the 64 MB upload cap.

**Memory:** the droplet was resized from 1 GB to 2 GB of RAM for this (2026-11-29); the server alone uses ~400 MB. mutool decodes images (375 MB for a
21 MB book), so it runs one book at a time, capped at 800 MB (`SHRINK_MEMORY_MB`), as the first process the kernel
kills when memory runs out; over the cap, the original is kept. Its two temporary files go on disk (deleted when it
ends), not in `/dev/shm`, which is RAM.

**Needs:** MuPDF 1.28.7's `mutool` on the droplet, built from source into `/usr/local/bin` (`Server/scripts/install-mupdf.sh`, installed 2026-11-29). Not Ubuntu 26.04's `mupdf-tools` (1.27): it segfaults recompressing some books' images (a Dilemme du Roi copy), which 1.28 shrinks (21.4 → 17.1 MB, 22 s, 310 MB). `deploy.sh` warns when
it's missing; without it books are kept as they come.
