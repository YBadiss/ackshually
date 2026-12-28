-- A link can let several people in, for a group chat (2026-12-28): `used_at` is when the last seat was taken, and
-- `used_by` is only kept for a link for one person.
ALTER TABLE invites
  ADD COLUMN seats int NOT NULL DEFAULT 1,
  ADD COLUMN taken int NOT NULL DEFAULT 0;
UPDATE invites SET taken = 1 WHERE used_at IS NOT NULL;
ALTER TABLE invites ADD CHECK (taken BETWEEN 0 AND seats);
