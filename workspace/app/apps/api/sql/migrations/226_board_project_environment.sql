CREATE TABLE IF NOT EXISTS project_environments (
  id text PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$'),
  name varchar(100) NOT NULL CHECK (length(trim(name)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO project_environments(id,name) VALUES
  ('orbit','Workspace'),('orbit-dev','Forge'),('safdoulas','Safdoulas'),
  ('suinda','Suindá'),('rumo','Rumo'),('gastro-oceanica','Gastro Oceânica'),
  ('control','Orbita Control'),('adope','Adope')
ON CONFLICT(id) DO NOTHING;

ALTER TABLE boards ADD COLUMN IF NOT EXISTS project_environment_id text;
UPDATE boards SET project_environment_id='orbit' WHERE project_environment_id IS NULL;

UPDATE boards SET project_environment_id='gastro-oceanica'
WHERE id='6f858652-d753-4819-88a6-f3165dc6e8ad'
  AND NOT is_inbox AND NOT is_collection;

ALTER TABLE boards ALTER COLUMN project_environment_id SET DEFAULT 'orbit';
ALTER TABLE boards ALTER COLUMN project_environment_id SET NOT NULL;
DO $$ BEGIN
  ALTER TABLE boards ADD CONSTRAINT boards_project_environment_fk
    FOREIGN KEY(project_environment_id) REFERENCES project_environments(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS boards_project_environment_idx ON boards(project_environment_id);
