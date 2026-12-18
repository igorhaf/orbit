-- Current account-scoped configuration for optional operational-agent hosts.
CREATE TABLE operational_agents (
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  namespace text NOT NULL,
  agent_key text NOT NULL,
  kind text NOT NULL,
  configuration text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, namespace, agent_key)
);
CREATE TABLE operational_agent_runs (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  namespace text NOT NULL,
  agent_key text NOT NULL,
  trigger text NOT NULL CHECK (trigger IN ('submission','event','operation')),
  request_key text NOT NULL,
  input_hash text NOT NULL CHECK (input_hash ~ '^[a-f0-9]{64}$'),
  status text NOT NULL CHECK (status IN ('running','success','error')),
  result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  UNIQUE(owner_id,namespace,request_key)
);
CREATE INDEX operational_agent_runs_owner_created ON operational_agent_runs(owner_id,namespace,created_at DESC);
CREATE TABLE operational_agent_steps (
  id uuid PRIMARY KEY,
  run_id uuid NOT NULL REFERENCES operational_agent_runs(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 5),
  agent_key text NOT NULL,
  configuration_hash text NOT NULL CHECK (configuration_hash ~ '^[a-f0-9]{64}$'),
  snapshot text NOT NULL,
  input_hash text NOT NULL CHECK (input_hash ~ '^[a-f0-9]{64}$'),
  output_hash text CHECK (output_hash ~ '^[a-f0-9]{64}$'),
  status text NOT NULL CHECK (status IN ('running','success','error')),
  model text NOT NULL,
  effort text NOT NULL,
  tools jsonb NOT NULL DEFAULT '[]'::jsonb,
  usage jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  UNIQUE(run_id,position)
);
