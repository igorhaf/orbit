-- Control was folded into the Workspace runtime. If an older database still
-- has its project board, preserve its cards and activity on the Workspace board
-- before removing the retired project identifier.
DO $$
DECLARE
  source_board record;
  workspace_board uuid;
  target_list uuid;
  next_position double precision;
BEGIN
  FOR source_board IN
    SELECT id FROM boards WHERE project_environment_id = 'control'
  LOOP
    SELECT id INTO workspace_board
      FROM boards
      WHERE project_environment_id = 'orbit' AND lower(trim(title)) = 'workspace'
        AND NOT is_inbox AND NOT is_collection
      LIMIT 1;
    IF workspace_board IS NULL THEN
      RAISE EXCEPTION 'Cannot retire Control board: canonical Workspace board is missing.';
    END IF;

    SELECT id INTO target_list FROM lists
      WHERE board_id = workspace_board AND lower(trim(title)) = 'backlog' AND archived_at IS NULL
      ORDER BY position LIMIT 1;
    IF target_list IS NULL THEN
      SELECT id INTO target_list FROM lists
        WHERE board_id = workspace_board AND archived_at IS NULL ORDER BY position LIMIT 1;
    END IF;
    IF target_list IS NULL THEN
      SELECT COALESCE(max(position), -1) + 1 INTO next_position FROM lists WHERE board_id = workspace_board;
      target_list := gen_random_uuid();
      INSERT INTO lists(id, board_id, title, position, created_at)
        VALUES (target_list, workspace_board, 'Backlog', next_position, now());
    END IF;

    SELECT COALESCE(max(position), -1) + 1 INTO next_position FROM cards WHERE list_id = target_list;
    WITH ordered AS (
      SELECT c.id, row_number() OVER (ORDER BY l.position, c.position, c.created_at, c.id) - 1 AS offset
      FROM cards c JOIN lists l ON l.id = c.list_id WHERE l.board_id = source_board.id
    )
    UPDATE cards c SET list_id = target_list, position = next_position + ordered.offset
      FROM ordered WHERE c.id = ordered.id;

    UPDATE activities SET board_id = workspace_board WHERE board_id = source_board.id;
    INSERT INTO board_visits(board_id, user_id, visited_at)
      SELECT workspace_board, user_id, visited_at FROM board_visits WHERE board_id = source_board.id
      ON CONFLICT (board_id, user_id) DO UPDATE
        SET visited_at = GREATEST(board_visits.visited_at, EXCLUDED.visited_at);
    INSERT INTO board_members(board_id, user_id, role)
      SELECT workspace_board, user_id, role FROM board_members WHERE board_id = source_board.id
      ON CONFLICT (board_id, user_id) DO NOTHING;
    UPDATE automation_events
      SET board_id = workspace_board, processed_at = COALESCE(processed_at, now())
      WHERE board_id = source_board.id;
    UPDATE cards SET target_board_id = workspace_board WHERE target_board_id = source_board.id;
    UPDATE calendar_source_settings SET target_board_id = workspace_board WHERE target_board_id = source_board.id;
    UPDATE board_architecture_contracts SET reference_board_id = workspace_board WHERE reference_board_id = source_board.id;
    UPDATE board_architecture_contracts SET board_id = workspace_board WHERE board_id = source_board.id;

    IF EXISTS (SELECT 1 FROM cards c JOIN lists l ON l.id = c.list_id WHERE l.board_id = source_board.id) THEN
      RAISE EXCEPTION 'Control board migration left cards behind.';
    END IF;
    DELETE FROM boards WHERE id = source_board.id;
  END LOOP;

  DELETE FROM project_environments WHERE id = 'control'
    AND NOT EXISTS (SELECT 1 FROM boards WHERE project_environment_id = 'control');
END $$;
