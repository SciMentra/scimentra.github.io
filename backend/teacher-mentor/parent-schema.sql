-- Apply to the existing TEACHER_DB. These tables do not alter teacher_gemini.
CREATE TABLE IF NOT EXISTS parent_api_credentials (
  uid TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  iv TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Parent setup grants its own connection after verified sign-in and guardian consent.
-- Teacher grants remain server-managed. Existing saved teacher access is preserved.
-- Guardian self-registration can coexist with teacher access verified by an approved school.
CREATE TABLE IF NOT EXISTS mentor_account_roles (
  uid TEXT PRIMARY KEY,
  parent_allowed INTEGER NOT NULL DEFAULT 0 CHECK(parent_allowed IN (0,1)),
  teacher_allowed INTEGER NOT NULL DEFAULT 0 CHECK(teacher_allowed IN (0,1))
);

-- Self-declared guardian consent. Older parent-preview-v1 registrations can connect
-- immediately and are upgraded to parent-tutor-v1 during connection setup.
CREATE TABLE IF NOT EXISTS parent_self_registrations (
  uid TEXT PRIMARY KEY,
  consent_version TEXT NOT NULL,
  registered_at TEXT NOT NULL
);
