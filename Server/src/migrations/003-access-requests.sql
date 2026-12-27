-- People without an invitation who asked for one. The link in the admins' email carries the token; only its hash is here.
CREATE TABLE access_requests (
  email text PRIMARY KEY CHECK (email = lower(email)),
  hash bytea NOT NULL UNIQUE,
  language text NOT NULL,
  created timestamptz NOT NULL
);
