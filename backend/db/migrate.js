import "../config/env.js";
import pg from "pg";
import { pathToFileURL } from "url";

const { Pool } = pg;

export const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  firebase_uid TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local', 'firebase')),
  phone TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT 'Not Selected' CHECK (gender IN ('Male', 'Female', 'Other', 'Not Selected')),
  dob TEXT NOT NULL DEFAULT '',
  address JSONB NOT NULL DEFAULT '{"line1":"","line2":""}'::jsonb,
  image TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_firebase_uid
  ON users (firebase_uid)
  WHERE firebase_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  image TEXT NOT NULL,
  speciality TEXT NOT NULL CHECK (speciality IN (
    'General Physician',
    'Gynecologist',
    'Dermatologist',
    'Pediatrician',
    'Neurologist',
    'Gastroenterologist'
  )),
  degree TEXT NOT NULL,
  experience TEXT NOT NULL,
  about TEXT NOT NULL,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  fees INTEGER NOT NULL CHECK (fees >= 0),
  avg_consult_mins INTEGER NOT NULL DEFAULT 15 CHECK (avg_consult_mins BETWEEN 5 AND 60),
  rating_avg NUMERIC(3, 1) NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  address JSONB NOT NULL DEFAULT '{"line1":"","line2":""}'::jsonb,
  slots_booked JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS queue_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  slot_date TEXT NOT NULL,
  current_token INTEGER NOT NULL DEFAULT 0,
  last_token_issued INTEGER NOT NULL DEFAULT 0,
  delay_minutes INTEGER NOT NULL DEFAULT 0 CHECK (delay_minutes BETWEEN 0 AND 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (doctor_id, slot_date)
);

CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES users(id) ON DELETE SET NULL,
  visit_type TEXT NOT NULL DEFAULT 'ONLINE' CHECK (visit_type IN ('ONLINE', 'WALK_IN')),
  walk_in_name TEXT NOT NULL DEFAULT '',
  walk_in_phone TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  slot_date TEXT NOT NULL,
  slot_time TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'REFUNDED')),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  token_number INTEGER NOT NULL,
  queue_status TEXT NOT NULL DEFAULT 'WAITING' CHECK (queue_status IN ('WAITING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
  priority_level TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority_level IN ('NORMAL', 'URGENT')),
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  checked_in_at TIMESTAMPTZ,
  called_at TIMESTAMPTZ,
  consultation_notes TEXT NOT NULL DEFAULT '',
  rating INTEGER CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  review_text TEXT NOT NULL DEFAULT '',
  attachment_key TEXT,
  attachment_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS priority_level TEXT NOT NULL DEFAULT 'NORMAL'
  CHECK (priority_level IN ('NORMAL', 'URGENT'));

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS checked_in BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS called_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_active_slot
  ON appointments (doctor_id, slot_date, slot_time)
  WHERE queue_status IN ('WAITING', 'IN_PROGRESS', 'COMPLETED');

CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date_token
  ON appointments (doctor_id, slot_date, token_number);

CREATE INDEX IF NOT EXISTS idx_appointments_waiting_priority
  ON appointments (doctor_id, slot_date, priority_level, token_number)
  WHERE queue_status = 'WAITING';

CREATE INDEX IF NOT EXISTS idx_appointments_patient_created
  ON appointments (patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS queue_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  slot_date TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'INFO' CHECK (level IN ('INFO', 'ALERT', 'TOKEN_CALL')),
  created_by_role TEXT NOT NULL DEFAULT 'doctor' CHECK (created_by_role IN ('doctor', 'admin', 'system')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_queue_announcements_doctor_date
  ON queue_announcements (doctor_id, slot_date, created_at DESC);

CREATE TABLE IF NOT EXISTS token_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  slot_date TEXT NOT NULL,
  token_number INTEGER NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'TOKEN_BOOKED',
    'TOKEN_CALLED',
    'TOKEN_UP_NEXT',
    'TOKEN_DELAY',
    'TOKEN_COMPLETED',
    'TOKEN_NO_SHOW',
    'TOKEN_REQUEUED',
    'TOKEN_CHECKED_IN',
    'TOKEN_PRIORITY',
    'TOKEN_CANCELLED'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_token_notifications_patient_created
  ON token_notifications (patient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_token_notifications_patient_unread
  ON token_notifications (patient_id)
  WHERE is_read = FALSE;

-- Hospital UHID (Unique Health ID) & clinical appointment metadata
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS uhid TEXT UNIQUE;

UPDATE users
SET uhid = 'MQ-' || TO_CHAR(NOW(), 'YYYY') || '-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 6))
WHERE uhid IS NULL;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS consultation_type TEXT NOT NULL DEFAULT 'IN_PERSON'
  CHECK (consultation_type IN ('IN_PERSON', 'TELEMEDICINE'));

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_uhid TEXT NOT NULL DEFAULT '';

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS contact_phone TEXT NOT NULL DEFAULT '';

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_age INTEGER
  CHECK (patient_age IS NULL OR (patient_age BETWEEN 0 AND 125));

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_gender TEXT NOT NULL DEFAULT '';

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_address TEXT NOT NULL DEFAULT '';
`;

export async function runMigrations() {
  // Prefer direct/unpooled connection for DDL migrations per Neon Postgres best practices
  const rawConnectionString =
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!rawConnectionString) {
    throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL is required for migrations");
  }
  const connectionString = rawConnectionString.replace(
    /sslmode=require\b/g,
    "sslmode=verify-full"
  );

  const migrationPool = new Pool({ connectionString, max: 2 });
  try {
    await migrationPool.query(SCHEMA_SQL);
  } finally {
    await migrationPool.end();
  }
}

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  runMigrations()
    .then(() => {
      console.log("Lakebase Postgres migrations applied successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
