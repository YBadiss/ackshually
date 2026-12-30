-- The photo asked with a question: the sha256 of its bytes, which are in the file store (photos.ts).
ALTER TABLE turns ADD COLUMN photo text CHECK (photo ~ '^[0-9a-f]{64}$');
