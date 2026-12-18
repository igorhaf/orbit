-- A project exists only while it has at least one linked board.
-- Remove legacy empty catalog entries; retain all project records that have boards.
DELETE FROM project_environments pe
WHERE NOT EXISTS (
  SELECT 1 FROM boards b WHERE b.project_environment_id=pe.id
);

CREATE OR REPLACE FUNCTION enforce_project_environment_has_board()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  environment_id text;
BEGIN
  IF TG_TABLE_NAME='project_environments' THEN
    environment_id := NEW.id;
  ELSE
    environment_id := OLD.project_environment_id;
  END IF;

  -- Deleting a project removes the entity entirely. Its boards remain protected
  -- by the existing project_environment foreign key.
  PERFORM id FROM project_environments WHERE id=environment_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM boards WHERE project_environment_id=environment_id
  ) THEN
    RAISE EXCEPTION 'A project environment must have at least one linked board.'
      USING ERRCODE='23514', CONSTRAINT='project_environment_requires_board';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS project_environment_requires_board ON project_environments;
CREATE CONSTRAINT TRIGGER project_environment_requires_board
AFTER INSERT OR UPDATE ON project_environments
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_project_environment_has_board();

DROP TRIGGER IF EXISTS board_keeps_project_environment_nonempty_delete ON boards;
CREATE CONSTRAINT TRIGGER board_keeps_project_environment_nonempty_delete
AFTER DELETE ON boards
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_project_environment_has_board();

DROP TRIGGER IF EXISTS board_keeps_project_environment_nonempty_update ON boards;
CREATE CONSTRAINT TRIGGER board_keeps_project_environment_nonempty_update
AFTER UPDATE OF project_environment_id,is_inbox,is_collection ON boards
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_project_environment_has_board();
