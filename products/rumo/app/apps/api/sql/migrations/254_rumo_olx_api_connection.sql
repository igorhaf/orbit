-- OAuth integration credentials are encrypted at rest. OAuth state is one-time.
CREATE TABLE rumo_olx_api_connections (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  encrypted_access_token text,
  requested_scopes text[] NOT NULL DEFAULT '{}',
  pending_state_hash text,
  pending_state_until timestamptz,
  webhook_secret_hash text,
  connected_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((pending_state_hash IS NULL) = (pending_state_until IS NULL))
);
