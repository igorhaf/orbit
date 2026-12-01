-- Every development project/environment owns one canonical board. Preserve
-- the current boards and their cards while separating the known projects that
-- were incorrectly created under the Workspace default.
INSERT INTO project_environments(id,name) VALUES
  ('core','Core'),
  ('muda','Muda'),
  ('semente','Semente')
ON CONFLICT(id) DO NOTHING;

UPDATE boards
SET project_environment_id='muda'
WHERE project_environment_id='orbit'
  AND lower(trim(title))='muda'
  AND NOT is_inbox AND NOT is_collection;

UPDATE boards
SET project_environment_id='semente'
WHERE project_environment_id='orbit'
  AND lower(trim(title))='semente'
  AND NOT is_inbox AND NOT is_collection;

-- Reuse the empty legacy platform board as the Control project board.
UPDATE boards b
SET project_environment_id='control', title='Orbita Control · Requisitos de desenvolvimento'
WHERE b.project_environment_id='orbit'
  AND lower(trim(b.title))='meada digital'
  AND NOT b.is_inbox AND NOT b.is_collection
  AND NOT EXISTS (SELECT 1 FROM lists l WHERE l.board_id=b.id);

DO $$
DECLARE duplicate_environment text;
BEGIN
  SELECT project_environment_id INTO duplicate_environment
  FROM boards
  WHERE NOT is_inbox AND NOT is_collection
  GROUP BY project_environment_id
  HAVING count(*) > 1
  ORDER BY project_environment_id
  LIMIT 1;

  IF duplicate_environment IS NOT NULL THEN
    RAISE EXCEPTION 'Mais de um quadro está vinculado ao projeto %. Reclassifique ou consolide os quadros antes de aplicar a migration 228.', duplicate_environment;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS boards_project_environment_one_board_idx
  ON boards(project_environment_id)
  WHERE NOT is_inbox AND NOT is_collection;
