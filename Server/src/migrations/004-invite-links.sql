-- Invitations are one-off links (2026-12-28): whoever opens one makes their account with it. The token is kept as it is,
-- so the person who made the link can share it again; it only ever makes one new account.
CREATE TABLE invites (
  id uuid PRIMARY KEY,
  token text NOT NULL UNIQUE,
  made_by uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  created timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  -- Null again when that account is deleted: the link stays used.
  used_by uuid REFERENCES users ON DELETE SET NULL
);
CREATE INDEX invites_made_by ON invites (made_by);
CREATE INDEX invites_used_by ON invites (used_by);

-- With a link, the code comes before the account: it's made when the code is typed.
ALTER TABLE sign_in_codes
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN email text CHECK (email = lower(email)),
  ADD COLUMN invite uuid REFERENCES invites ON DELETE CASCADE,
  ADD CHECK (user_id IS NOT NULL OR (email IS NOT NULL AND invite IS NOT NULL));
CREATE INDEX sign_in_codes_invite ON sign_in_codes (invite);

-- Signs the iPhone app in from the website: works once, for a few minutes.
CREATE TABLE app_passes (
  hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX app_passes_user ON app_passes (user_id);

-- Nobody asks for an invitation anymore.
DROP TABLE access_requests;
