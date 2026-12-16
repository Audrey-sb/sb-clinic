-- Parkside Dental booking schema. Idempotent: safe to run more than once.
-- All data is fictional. Times in opening_hours are local clinic time
-- (Australia/Sydney); bookings store real instants as timestamptz.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS services (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480),
  price_cents integer NOT NULL CHECK (price_cents >= 0)
);

CREATE TABLE IF NOT EXISTS dentists (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  role text NOT NULL,
  bio text NOT NULL
);

-- Which dentist offers which service.
CREATE TABLE IF NOT EXISTS dentist_services (
  dentist_id integer NOT NULL REFERENCES dentists (id) ON DELETE CASCADE,
  service_id integer NOT NULL REFERENCES services (id) ON DELETE CASCADE,
  PRIMARY KEY (dentist_id, service_id)
);

-- weekday: 0 = Sunday ... 6 = Saturday. No row for a weekday means closed.
CREATE TABLE IF NOT EXISTS opening_hours (
  weekday smallint PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  open_time time NOT NULL,
  close_time time NOT NULL,
  CHECK (close_time > open_time)
);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  service_id integer NOT NULL REFERENCES services (id),
  dentist_id integer NOT NULL REFERENCES dentists (id),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  patient_name text NOT NULL,
  patient_phone text NOT NULL,
  patient_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  -- The double-booking guard. Two active bookings for one dentist can never
  -- overlap, even when two requests arrive at the same moment: the database
  -- rejects the second with error 23P01. A cancelled booking drops out of the
  -- constraint, which is what frees its slot again.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    dentist_id WITH =,
    tstzrange(starts_at, ends_at) WITH &&
  ) WHERE (status <> 'cancelled')
);

CREATE INDEX IF NOT EXISTS bookings_starts_at_idx ON bookings (starts_at);
CREATE INDEX IF NOT EXISTS bookings_dentist_starts_idx ON bookings (dentist_id, starts_at);
