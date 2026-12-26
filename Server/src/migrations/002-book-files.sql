-- Which books an account has. The files themselves are in the file store (fileStore.ts), one copy per book.
CREATE TABLE user_books (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  book text NOT NULL CHECK (book ~ '^[0-9a-f]{64}$'),
  added timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book)
);
CREATE INDEX user_books_book ON user_books (book);

-- The file store kept in Postgres (postgresFiles.ts). Nothing else reads these two tables.
CREATE TABLE files (
  key text PRIMARY KEY,
  size bigint NOT NULL,
  updated timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE file_chunks (
  key text NOT NULL REFERENCES files ON DELETE CASCADE,
  n int NOT NULL,
  bytes bytea NOT NULL,
  PRIMARY KEY (key, n)
);
-- PDFs are compressed already.
ALTER TABLE file_chunks ALTER COLUMN bytes SET STORAGE EXTERNAL;
