# Accounts' PDFs are kept in Postgres, behind an interface

**Decision** (owner, 26 December 2026): the PDFs of accounts are stored in the database, not in DigitalOcean Spaces. The
server reaches them through a small interface (`Server/src/fileStore.ts`: put, get, delete, list), so moving to Spaces or
S3 is one new class and a copy of the files.

**How it works:**
- One copy per PDF. An account has a reference to it, and sees only the books it uploaded itself.
- The server's disk is a cache: a book it lost comes back from the database, already shrunk, read (OCR) and indexed.
- Removing a book keeps it while anything in that library uses it, hidden things included. Its files are erased when no
  account has it, for example after an account is deleted.
- Files are cut in 1 MB pieces, because the database server has only 512 MB of memory.

**Why:** all the books on the server are 61 MB (12 books, the largest 19 MB), and the database includes 10 GB. One place
to back up, no other service, key or bill.

**When to move:** around 5 GB of files, or if we preload the 1,000 most popular games.

**Replaces:** Spaces for PDFs in `2026-12-26-accounts-and-library.md`.
