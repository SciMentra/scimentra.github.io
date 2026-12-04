-- Apply only to the separate parent credentials database, never the teacher database.
CREATE TABLE IF NOT EXISTS parent_api_credentials (
  uid TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  iv TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
