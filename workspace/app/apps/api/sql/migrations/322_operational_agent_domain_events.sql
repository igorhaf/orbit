-- Current event subscriptions are derived from protected agent configuration.
-- Durable internal deliveries contain resource identity, not the domain payload.
CREATE TABLE operational_agent_event_subscriptions (
  owner_id uuid NOT NULL,
  namespace text NOT NULL,
  agent_key text NOT NULL,
  event_type text NOT NULL,
  PRIMARY KEY(owner_id,namespace,agent_key,event_type),
  FOREIGN KEY(owner_id,namespace,agent_key) REFERENCES operational_agents(owner_id,namespace,agent_key) ON DELETE CASCADE
);
CREATE INDEX operational_agent_event_subscriptions_route ON operational_agent_event_subscriptions(owner_id,namespace,event_type);
CREATE TABLE operational_agent_event_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  namespace text NOT NULL,
  agent_key text NOT NULL,
  event_type text NOT NULL,
  event_key text NOT NULL,
  resource_id uuid NOT NULL,
  resource_revision bigint NOT NULL CHECK(resource_revision>0),
  state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','success','error','cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
  lease_id uuid,
  lease_until timestamptz,
  run_id uuid REFERENCES operational_agent_runs(id) ON DELETE SET NULL,
  failure_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  UNIQUE(owner_id,namespace,agent_key,event_type,event_key)
);
CREATE INDEX operational_agent_event_jobs_claim ON operational_agent_event_jobs(namespace,state,created_at);
ALTER TABLE operational_agent_runs ADD COLUMN heartbeat_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE operational_agent_runs ADD COLUMN failure_code text;
CREATE INDEX operational_agent_runs_heartbeat ON operational_agent_runs(heartbeat_at) WHERE status='running';
