ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS is_matrix boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_enabled boolean NOT NULL DEFAULT true;

WITH oldest AS (
  SELECT id FROM workspaces ORDER BY is_matrix DESC,(archived_at IS NULL) DESC,created_at,id LIMIT 1
)
UPDATE workspaces
SET is_matrix=(workspaces.id=(SELECT id FROM oldest)),
    is_enabled=CASE WHEN workspaces.id=(SELECT id FROM oldest) THEN true
                    WHEN workspaces.archived_at IS NOT NULL THEN false ELSE workspaces.is_enabled END,
    archived_at=CASE WHEN workspaces.id=(SELECT id FROM oldest) THEN NULL ELSE workspaces.archived_at END;

CREATE UNIQUE INDEX IF NOT EXISTS workspaces_single_matrix_idx
  ON workspaces ((is_matrix)) WHERE is_matrix;

DO $$ BEGIN
  ALTER TABLE workspaces ADD CONSTRAINT workspaces_matrix_enabled_check CHECK (NOT is_matrix OR is_enabled);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
