-- A board must always be attached deliberately to a project environment.
-- Migration 226 assigned legacy rows to `orbit`; keeping that value as a
-- column default silently misclassified any future insert that omitted it.
ALTER TABLE boards ALTER COLUMN project_environment_id DROP DEFAULT;
ALTER TABLE boards ALTER COLUMN project_environment_id SET NOT NULL;

DO $$ BEGIN
  ALTER TABLE boards ADD CONSTRAINT boards_project_environment_fk
    FOREIGN KEY(project_environment_id) REFERENCES project_environments(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
