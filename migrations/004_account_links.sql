CREATE TABLE account_links (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  purpose text NOT NULL CHECK(purpose IN ('reset','verify')),
  expires_at timestamptz NOT NULL,
  UNIQUE(user_id,purpose)
);
