CREATE TABLE IF NOT EXISTS trello_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  trello_board_id varchar(64) NOT NULL,
  trello_board_name varchar(160) NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(board_id, trello_board_id)
);
CREATE TABLE IF NOT EXISTS trello_list_mappings (
  connection_id uuid NOT NULL REFERENCES trello_connections(id) ON DELETE CASCADE,
  trello_list_id varchar(64) NOT NULL,
  trello_list_name varchar(160),
  orbit_list_id uuid NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  PRIMARY KEY(connection_id, trello_list_id),
  UNIQUE(connection_id, orbit_list_id)
);
ALTER TABLE trello_list_mappings ADD COLUMN IF NOT EXISTS trello_list_name varchar(160);
CREATE TABLE IF NOT EXISTS trello_card_mappings (
  connection_id uuid NOT NULL REFERENCES trello_connections(id) ON DELETE CASCADE,
  trello_card_id varchar(64) NOT NULL,
  orbit_card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  last_trello_activity timestamptz,
  last_orbit_update timestamptz,
  PRIMARY KEY(connection_id, trello_card_id),
  UNIQUE(connection_id, orbit_card_id)
);
CREATE INDEX IF NOT EXISTS trello_connections_board_idx ON trello_connections(board_id);

-- A create may have reached the provider even when its response was lost.
CREATE TABLE IF NOT EXISTS trello_create_attempts (
  connection_id uuid NOT NULL REFERENCES trello_connections(id) ON DELETE CASCADE,
  orbit_card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  orbit_updated_at timestamptz NOT NULL,
  remote_card_id varchar(64),
  remote_activity_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(connection_id, orbit_card_id)
);
