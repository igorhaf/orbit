ALTER TABLE card_change_impacts
  DROP CONSTRAINT card_change_impacts_classification_source_check,
  ADD CONSTRAINT card_change_impacts_classification_source_check
    CHECK (classification_source IN ('manual', 'ai', 'deterministic')),
  ADD COLUMN IF NOT EXISTS provenance jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(provenance) = 'object' AND octet_length(provenance::text) <= 8192),
  ADD COLUMN IF NOT EXISTS review_required boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION orbit_card_change_impact_snapshot(row_data jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT jsonb_build_object(
    'component_ids', row_data->'component_ids',
    'core_affected', row_data->'core_affected',
    'core_version', row_data->'core_version',
    'plugin_ids', row_data->'plugin_ids',
    'plugin_versions', row_data->'plugin_versions',
    'plugin_metadata', row_data->'plugin_metadata',
    'classification_source', row_data->'classification_source',
    'rationale', row_data->'rationale',
    'confidence', row_data->'confidence',
    'updated_by', row_data->'updated_by',
    'provenance', row_data->'provenance',
    'review_required', row_data->'review_required'
  )
$$;
