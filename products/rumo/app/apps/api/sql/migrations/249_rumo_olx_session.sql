CREATE TABLE rumo_olx_sessions (
 owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 encrypted_state text,
 state text NOT NULL DEFAULT 'not_configured' CHECK(state IN ('not_configured','authentication_required','valid','expired','unknown')),
 check_interval_minutes integer NOT NULL DEFAULT 30 CHECK(check_interval_minutes BETWEEN 5 AND 1440),
 last_checked_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
