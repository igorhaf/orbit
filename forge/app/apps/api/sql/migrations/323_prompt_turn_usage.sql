-- A prompt run can resume across several immutable context manifests.
-- Each provider turn is accounted for once, against the plan captured on its manifest.
CREATE TABLE prompt_turn_usage (
  manifest_id uuid PRIMARY KEY REFERENCES context_run_manifests(id) ON DELETE CASCADE,
  receipt jsonb NOT NULL CHECK(jsonb_typeof(receipt)='object' AND COALESCE(receipt->>'schemaVersion','')='1'),
  created_at timestamptz NOT NULL DEFAULT now()
);
