CREATE TABLE IF NOT EXISTS orbit_private_service_nonces (
  nonce uuid PRIMARY KEY,
  scope text NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS orbit_private_service_nonces_expiry
  ON orbit_private_service_nonces (expires_at);
