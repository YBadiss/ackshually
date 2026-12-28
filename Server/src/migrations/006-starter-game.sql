-- When it was decided whether the account gets the starter game (library.ts); null until its library is next read.
ALTER TABLE users ADD COLUMN starter timestamptz;
