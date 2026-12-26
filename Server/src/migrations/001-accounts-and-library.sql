-- Accounts and the synced library (#141). Applied once by postgres.ts; never edit a released migration, add another.

CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text,
  invited_by uuid REFERENCES users ON DELETE SET NULL,
  created timestamptz NOT NULL DEFAULT now(),
  first_sign_in timestamptz,
  disabled_at timestamptz,
  -- The revision of the library's latest change: every changed row takes the next one, under this row's lock.
  revision bigint NOT NULL DEFAULT 0
);

-- A code is checked together with the random request id its device got, so a copy of this table can't be brute-forced.
CREATE TABLE sign_in_codes (
  hash bytea PRIMARY KEY,
  code_hash bytea NOT NULL,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  attempts int NOT NULL DEFAULT 0
);
CREATE INDEX sign_in_codes_user ON sign_in_codes (user_id);

-- One per signed-in device.
CREATE TABLE refresh_tokens (
  hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  platform text NOT NULL,
  created timestamptz NOT NULL DEFAULT now(),
  last_used timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX refresh_tokens_user ON refresh_tokens (user_id);

-- The library. Ids come from the devices, so they are only unique within an account: every key starts with user_id.
-- Deleting sets deleted_at; only deleting the account removes rows.
CREATE TABLE games (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id uuid NOT NULL,
  title text NOT NULL,
  added timestamptz NOT NULL,
  last_opened timestamptz NOT NULL,
  play_language text,
  books jsonb NOT NULL,
  deleted_at timestamptz,
  revision bigint NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX games_revision ON games (user_id, revision);

CREATE TABLE game_sessions (
  user_id uuid NOT NULL,
  id uuid NOT NULL,
  game_id uuid NOT NULL,
  started timestamptz NOT NULL,
  ended timestamptz,
  language text,
  books jsonb NOT NULL,
  deleted_at timestamptz,
  revision bigint NOT NULL,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, game_id) REFERENCES games ON DELETE CASCADE
);
CREATE INDEX game_sessions_revision ON game_sessions (user_id, revision);
CREATE INDEX game_sessions_game ON game_sessions (user_id, game_id);

CREATE TABLE turns (
  user_id uuid NOT NULL,
  id uuid NOT NULL,
  session_id uuid NOT NULL,
  asked timestamptz NOT NULL,
  question text NOT NULL,
  answer jsonb NOT NULL,
  raw_text text NOT NULL,
  -- The books it was asked with (sha256), in order: its evidence pages count through them.
  books jsonb NOT NULL,
  rating boolean,
  model text,
  usage jsonb,
  deleted_at timestamptz,
  revision bigint NOT NULL,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, session_id) REFERENCES game_sessions ON DELETE CASCADE
);
CREATE INDEX turns_revision ON turns (user_id, revision);
CREATE INDEX turns_session ON turns (user_id, session_id);
