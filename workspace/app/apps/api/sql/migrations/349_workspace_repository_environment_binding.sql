ALTER TABLE workspace_product_repositories
  ADD COLUMN IF NOT EXISTS project_environment_id text;

UPDATE workspace_product_repositories
SET project_environment_id=CASE component_id
  WHEN 'workspace' THEN 'orbit'
  WHEN 'forge' THEN 'orbit-dev'
  WHEN 'core' THEN 'core'
  WHEN 'gastro-oceanica' THEN 'gastro-oceanica'
  WHEN 'rumo' THEN 'rumo'
END
WHERE project_environment_id IS NULL;

ALTER TABLE workspace_product_repositories
  ALTER COLUMN project_environment_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS workspace_product_repositories_environment_idx
  ON workspace_product_repositories(project_environment_id);

DO $$ BEGIN
  ALTER TABLE workspace_product_repositories
    ADD CONSTRAINT workspace_product_repositories_environment_fk
    FOREIGN KEY(project_environment_id) REFERENCES project_environments(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
