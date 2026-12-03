CREATE TABLE IF NOT EXISTS teacher_gemini (
  uid TEXT PRIMARY KEY NOT NULL,
  iv TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
