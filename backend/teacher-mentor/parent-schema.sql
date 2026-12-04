-- Apply to the existing TEACHER_DB. These tables do not alter teacher_gemini.
CREATE TABLE IF NOT EXISTS parent_api_credentials (
  uid TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  iv TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Administrator-managed role grants. Existing teachers without a role row retain legacy access.
-- Explicit parent-only rows cannot access teacher endpoints; dual-role accounts must be granted both.
CREATE TABLE IF NOT EXISTS mentor_account_roles (
  uid TEXT PRIMARY KEY,
  parent_allowed INTEGER NOT NULL DEFAULT 0 CHECK(parent_allowed IN (0,1)),
  teacher_allowed INTEGER NOT NULL DEFAULT 0 CHECK(teacher_allowed IN (0,1))
);

-- Self-declared parent registration, not verified guardianship or AI eligibility.
CREATE TABLE IF NOT EXISTS parent_self_registrations (
  uid TEXT PRIMARY KEY,
  consent_version TEXT NOT NULL,
  registered_at TEXT NOT NULL
);
