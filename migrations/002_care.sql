CREATE TABLE doctors (
  user_id integer PRIMARY KEY REFERENCES users,
  registration text UNIQUE NOT NULL,
  specialty text NOT NULL,
  qualification text NOT NULL,
  experience integer NOT NULL CHECK (experience BETWEEN 0 AND 80),
  fee integer NOT NULL CHECK (fee BETWEEN 0 AND 1000000),
  city text NOT NULL,
  clinic text NOT NULL,
  bio text NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected')),
  reviewed_by integer REFERENCES users,
  reviewed_at timestamptz
);
CREATE INDEX directory ON doctors(state,city,specialty);
CREATE TABLE slots (
  id serial PRIMARY KEY,
  doctor_id integer NOT NULL REFERENCES doctors,
  starts_at timestamptz NOT NULL,
  mode text NOT NULL CHECK(mode IN ('clinic','online')),
  UNIQUE(doctor_id,starts_at),
  CHECK(extract(minute FROM starts_at) IN (0,30) AND extract(second FROM starts_at)=0)
);
CREATE TABLE dependents (
  id serial PRIMARY KEY,
  owner_id integer NOT NULL REFERENCES users,
  name text NOT NULL,
  relationship text NOT NULL,
  birth_date date NOT NULL,
  UNIQUE(owner_id,id)
);
CREATE TABLE appointments (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES users,
  dependent_id integer,
  slot_id integer NOT NULL REFERENCES slots,
  fee integer NOT NULL CHECK(fee>=0),
  reason text NOT NULL,
  shared_profile jsonb,
  status text NOT NULL DEFAULT 'booked' CHECK(status IN ('booked','cancelled','completed')),
  booked_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(patient_id,dependent_id) REFERENCES dependents(owner_id,id)
);
CREATE UNIQUE INDEX occupied ON appointments(slot_id) WHERE status <> 'cancelled';
CREATE INDEX patient_visits ON appointments(patient_id,booked_at DESC);
CREATE TABLE consultations (
  appointment_id integer PRIMARY KEY REFERENCES appointments,
  summary text NOT NULL,
  follow_up date,
  signed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE prescriptions (
  id serial PRIMARY KEY,
  appointment_id integer NOT NULL REFERENCES consultations,
  medicine text NOT NULL,
  instructions text NOT NULL,
  duration text NOT NULL
);
CREATE TABLE messages (
  id serial PRIMARY KEY,
  appointment_id integer NOT NULL REFERENCES appointments,
  author_id integer NOT NULL REFERENCES users,
  body text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversation_order ON messages(appointment_id,id);
CREATE TABLE payments (
  appointment_id integer PRIMARY KEY REFERENCES appointments,
  amount integer NOT NULL,
  method text NOT NULL CHECK(method IN ('cash','transfer')),
  recorded_by integer NOT NULL REFERENCES users,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reviews (
  appointment_id integer PRIMARY KEY REFERENCES consultations,
  rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment text NOT NULL,
  published boolean NOT NULL DEFAULT false
);
CREATE TABLE documents (
  id serial PRIMARY KEY,
  owner_id integer NOT NULL REFERENCES users,
  title text NOT NULL,
  mime text NOT NULL,
  contents bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE attachments (
  appointment_id integer REFERENCES appointments,
  document_id integer REFERENCES documents,
  PRIMARY KEY(appointment_id,document_id)
);
CREATE TABLE reminders (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES users,
  label text NOT NULL,
  at_time time NOT NULL,
  taken_on date
);
CREATE TABLE notifications (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  seen boolean NOT NULL DEFAULT false
);
CREATE INDEX inbox ON notifications(user_id,id DESC);
CREATE TABLE audit_events (
  id serial PRIMARY KEY,
  actor_id integer NOT NULL REFERENCES users,
  action text NOT NULL,
  target integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
