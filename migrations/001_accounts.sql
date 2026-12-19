CREATE TABLE users (
  id serial PRIMARY KEY,
  name text NOT NULL,
  email text UNIQUE NOT NULL CHECK (email = lower(email)),
  password text NOT NULL,
  role text NOT NULL DEFAULT 'patient' CHECK(role IN ('patient','doctor','admin')),
  active boolean NOT NULL DEFAULT true,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_owner ON sessions(user_id);
CREATE TABLE health_profiles (
  user_id integer PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  age integer CHECK (age BETWEEN 1 AND 120),
  gender text,
  conditions jsonb NOT NULL DEFAULT '[]',
  allergies jsonb NOT NULL DEFAULT '[]',
  current_medications jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE triage_sessions (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  thread uuid NOT NULL DEFAULT gen_random_uuid(),
  messages jsonb NOT NULL,
  triage_level text,
  summary text NOT NULL,
  report jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, thread)
);
CREATE INDEX recent_chats ON triage_sessions(user_id,created_at DESC);
CREATE TABLE medication_checks (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  medications_input text NOT NULL,
  schedule_result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX recent_checks ON medication_checks(user_id,created_at DESC);
