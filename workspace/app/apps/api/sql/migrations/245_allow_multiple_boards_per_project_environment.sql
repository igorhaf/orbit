-- Projects may have multiple development boards. Keep each board's explicit
-- project_environment_id foreign key; remove only the former cardinality rule.
DROP INDEX IF EXISTS boards_project_environment_one_board_idx;
