DO $$
BEGIN
 IF EXISTS (
   SELECT 1
   FROM record_board_phases phase
   LEFT JOIN lists item ON item.id=phase.list_id
   WHERE item.id IS NULL OR item.board_id<>phase.board_id
 ) THEN
   RAISE EXCEPTION 'record board phase references a list from another board';
 END IF;
END $$;

ALTER TABLE lists
 ADD CONSTRAINT lists_board_id_id_unique UNIQUE(board_id,id);

ALTER TABLE record_board_phases
 ADD CONSTRAINT record_board_phases_board_list_fk
 FOREIGN KEY(board_id,list_id) REFERENCES lists(board_id,id) ON DELETE CASCADE;
