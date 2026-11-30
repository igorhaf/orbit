CREATE INDEX IF NOT EXISTS auth_mfa_challenges_recent_idx
  ON auth_mfa_challenges(user_id,purpose,created_at DESC);
