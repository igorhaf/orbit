CREATE TABLE IF NOT EXISTS workspace_codex_gateway_nonces (
  nonce uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS workspace_codex_gateway_nonces_expiry
  ON workspace_codex_gateway_nonces (expires_at);
