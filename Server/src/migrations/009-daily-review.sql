-- The daily review (2027-01-01): a row per UTC day that was read, and what Claude noted about some of its answers. A note
-- points to its question instead of copying it, so it goes when the account does.
CREATE TABLE reviews (
  day date PRIMARY KEY,
  made timestamptz NOT NULL,
  -- How many questions were read.
  questions int NOT NULL
);
CREATE TABLE review_notes (
  day date NOT NULL REFERENCES reviews ON DELETE CASCADE,
  user_id uuid NOT NULL,
  turn_id uuid NOT NULL,
  -- The order Claude gave them: the most useful first.
  n int NOT NULL,
  note text NOT NULL,
  PRIMARY KEY (user_id, turn_id),
  FOREIGN KEY (user_id, turn_id) REFERENCES turns ON DELETE CASCADE
);
CREATE INDEX review_notes_day ON review_notes (day);
