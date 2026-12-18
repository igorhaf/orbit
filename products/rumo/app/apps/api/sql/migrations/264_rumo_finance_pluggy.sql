CREATE TABLE rumo_finance_settings (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  payload_ciphertext text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  sync_enabled boolean NOT NULL DEFAULT true,
  sync_interval_seconds integer NOT NULL DEFAULT 86400 CHECK (sync_interval_seconds BETWEEN 86400 AND 604800),
  webhook_enabled boolean NOT NULL DEFAULT false,
  autonomy text NOT NULL DEFAULT 'confirm' CHECK (autonomy IN ('confirm','low_risk')),
  last_test_at timestamptz,
  last_test_status text CHECK (last_test_status IS NULL OR last_test_status IN ('success','failed')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rumo_finance_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_item_id text NOT NULL CHECK (length(provider_item_id) BETWEEN 8 AND 100),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','updated','partial_success','login_error','error','deleted')),
  consent_expires_at timestamptz,
  metadata_ciphertext text,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error_code text,
  sync_lease_until timestamptz,
  sync_lease_token uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, provider_item_id),
  UNIQUE (id, owner_id)
);
CREATE INDEX rumo_finance_connections_owner_updated ON rumo_finance_connections(owner_id, updated_at DESC);

-- Provider snapshots are append-only and encrypted; a changed external value creates a new revision.
CREATE TABLE rumo_finance_source_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL,
  provider_item_id text NOT NULL,
  record_kind text NOT NULL CHECK (record_kind IN ('account','transaction','bill','investment','event_tombstone')),
  provider_record_id text NOT NULL,
  account_ref text,
  record_date date,
  currency char(3),
  direction text CHECK (direction IS NULL OR direction IN ('income','expense','unknown')),
  revision integer NOT NULL CHECK (revision > 0),
  source_hash char(64) NOT NULL CHECK (source_hash ~ '^[a-f0-9]{64}$'),
  payload_ciphertext text NOT NULL,
  deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (connection_id, owner_id) REFERENCES rumo_finance_connections(id, owner_id) ON DELETE CASCADE,
  UNIQUE (owner_id, provider_item_id, record_kind, provider_record_id, revision)
);
CREATE INDEX rumo_finance_source_latest ON rumo_finance_source_versions(owner_id, provider_item_id, record_kind, provider_record_id, revision DESC);
CREATE INDEX rumo_finance_source_date ON rumo_finance_source_versions(owner_id, record_kind, record_date DESC) WHERE deleted = false;
CREATE INDEX rumo_finance_source_account_ref ON rumo_finance_source_versions(owner_id, account_ref, record_date DESC) WHERE record_kind = 'transaction' AND deleted = false;

CREATE TABLE rumo_finance_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name_hash char(64) NOT NULL,
  name_ciphertext text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, name_hash),
  UNIQUE (id, owner_id)
);

CREATE TABLE rumo_finance_classifications (
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_item_id text NOT NULL,
  provider_transaction_id text NOT NULL,
  category_id uuid,
  note_ciphertext text,
  split_payload_ciphertext text,
  confirmed_by_user boolean NOT NULL DEFAULT false,
  source text NOT NULL CHECK (source IN ('user','agent','rule')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, provider_item_id, provider_transaction_id),
  FOREIGN KEY (category_id, owner_id) REFERENCES rumo_finance_categories(id, owner_id)
);

CREATE TABLE rumo_finance_manual_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  currency char(3) NOT NULL,
  kind text NOT NULL CHECK (kind IN ('income','expense')),
  category_id uuid,
  payload_ciphertext text NOT NULL,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (category_id, owner_id) REFERENCES rumo_finance_categories(id, owner_id),
  UNIQUE (id, owner_id)
);
CREATE INDEX rumo_finance_manual_entries_owner_date ON rumo_finance_manual_entries(owner_id, entry_date DESC);

CREATE TABLE rumo_finance_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id uuid,
  payload_ciphertext text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (category_id, owner_id) REFERENCES rumo_finance_categories(id, owner_id)
);
CREATE INDEX rumo_finance_budgets_owner_status ON rumo_finance_budgets(owner_id, status, updated_at DESC);

CREATE TABLE rumo_finance_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payload_ciphertext text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rumo_finance_goals_owner_status ON rumo_finance_goals(owner_id, status, updated_at DESC);

-- Versioned personal facts are separate from raw provider records and are encrypted at rest.
CREATE TABLE rumo_finance_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  knowledge_key text NOT NULL CHECK (knowledge_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  revision integer NOT NULL CHECK (revision > 0),
  source text NOT NULL CHECK (source IN ('declared','confirmed','inference','calculation')),
  confidence numeric(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  value_ciphertext text NOT NULL,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  supersedes_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, knowledge_key, revision),
  UNIQUE (id, owner_id),
  FOREIGN KEY (supersedes_id, owner_id) REFERENCES rumo_finance_knowledge(id, owner_id)
);
CREATE UNIQUE INDEX rumo_finance_knowledge_current ON rumo_finance_knowledge(owner_id,knowledge_key) WHERE valid_until IS NULL;
CREATE INDEX rumo_finance_knowledge_lookup ON rumo_finance_knowledge(owner_id,valid_until,knowledge_key);

CREATE TABLE rumo_finance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_event_id text NOT NULL,
  provider_item_id text NOT NULL,
  event_type text NOT NULL,
  payload_ciphertext text NOT NULL,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','processing','processed','failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error_code text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (owner_id, provider_event_id)
);
CREATE INDEX rumo_finance_events_queue ON rumo_finance_events(state, received_at) WHERE state IN ('queued','failed');

ALTER TABLE prompt_conversations DROP CONSTRAINT IF EXISTS prompt_conversations_agent_id_check;
ALTER TABLE prompt_conversations ADD CONSTRAINT prompt_conversations_agent_id_check CHECK (agent_id IN ('general','nutrition','finance'));
