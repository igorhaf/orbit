CREATE TABLE IF NOT EXISTS workspace_control_gateway_nonces (
  nonce uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspace_control_gateway_nonces_expiry
  ON workspace_control_gateway_nonces (expires_at);
