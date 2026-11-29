CREATE TABLE IF NOT EXISTS forge_run_gateway_nonces (
  nonce uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS forge_run_gateway_nonces_expiry
  ON forge_run_gateway_nonces (expires_at);
