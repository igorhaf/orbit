-- One encrypted recovery plan per administrator until files and settings converge.
CREATE TABLE IF NOT EXISTS credential_migration_recovery (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  plan_encrypted text NOT NULL
);
