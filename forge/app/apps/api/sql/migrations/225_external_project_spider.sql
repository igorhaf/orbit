CREATE TABLE external_spider_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  saas_plugin_id text NOT NULL,
  source_url text NOT NULL,
  allowed_hostname text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed')),
  max_depth smallint NOT NULL DEFAULT 2 CHECK (max_depth BETWEEN 0 AND 3),
  max_pages smallint NOT NULL DEFAULT 30 CHECK (max_pages BETWEEN 1 AND 80),
  pages_seen integer NOT NULL DEFAULT 0 CHECK (pages_seen >= 0),
  pages_succeeded integer NOT NULL DEFAULT 0 CHECK (pages_succeeded >= 0),
  last_error_code text,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX external_spider_jobs_workspace_idx ON external_spider_jobs(workspace_id, created_at DESC);

CREATE TABLE external_spider_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES external_spider_jobs(id) ON DELETE CASCADE,
  source_url text NOT NULL,
  depth smallint NOT NULL CHECK (depth BETWEEN 0 AND 3),
  http_status smallint,
  content_sha256 text,
  title text NOT NULL DEFAULT '',
  excerpt text NOT NULL DEFAULT '',
  sensitive_signals text[] NOT NULL DEFAULT '{}',
  review_state text NOT NULL DEFAULT 'pending_review' CHECK (review_state IN ('pending_review','approved_for_ai','rejected')),
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(job_id, source_url)
);
CREATE INDEX external_spider_evidence_job_idx ON external_spider_evidence(job_id, depth, fetched_at);

CREATE TABLE external_spider_demands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES external_spider_jobs(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (length(category) BETWEEN 1 AND 120),
  classification text NOT NULL CHECK (classification IN ('observed','inferred','gap')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 180),
  description text NOT NULL CHECK (length(description) BETWEEN 1 AND 5000),
  evidence_note text NOT NULL DEFAULT '' CHECK (length(evidence_note) <= 1000),
  source_evidence_ids uuid[] NOT NULL DEFAULT '{}',
  review_state text NOT NULL DEFAULT 'review_required' CHECK (review_state IN ('review_required','approved','rejected')),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz
);
CREATE INDEX external_spider_demands_job_idx ON external_spider_demands(job_id, created_at);

CREATE TABLE external_spider_job_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id uuid NOT NULL REFERENCES external_spider_jobs(id) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  level text NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')),
  stage text NOT NULL CHECK (length(stage) BETWEEN 1 AND 80),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 500)
);
CREATE INDEX external_spider_job_events_cursor_idx ON external_spider_job_events(job_id,id);

INSERT INTO plugin_settings(plugin_id,enabled)
VALUES ('external-project-spider',false),('iclinic-project-spider',false)
ON CONFLICT(plugin_id) DO NOTHING;
