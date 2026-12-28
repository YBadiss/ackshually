-- The iPhone fills in a code from an email it already has, not always the last one (2026-12-28): any code sent to an address
-- in the last minutes works for it, once per platform. So a used one stays until it expires.
ALTER TABLE sign_in_codes
  -- This request signed someone in: it's over.
  ADD COLUMN spent boolean NOT NULL DEFAULT false,
  -- The platforms its code signed in on, with this request or a later one.
  ADD COLUMN used_on text[] NOT NULL DEFAULT '{}';
UPDATE sign_in_codes c SET email = u.email FROM users u WHERE u.id = c.user_id AND c.email IS NULL;
CREATE INDEX sign_in_codes_email ON sign_in_codes (email);
