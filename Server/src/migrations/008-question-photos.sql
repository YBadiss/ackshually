-- The photos asked with a question: the sha256 of each one's bytes, which are in the file store (photos.ts).
ALTER TABLE turns ADD COLUMN photos jsonb;
