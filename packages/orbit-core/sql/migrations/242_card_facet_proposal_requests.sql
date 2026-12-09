CREATE TABLE card_facet_proposal_requests (
  card_id uuid NOT NULL REFERENCES cards(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  request_key text NOT NULL CHECK (length(btrim(request_key)) BETWEEN 1 AND 200),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{64}$'),
  status text NOT NULL CHECK (status IN ('generating', 'completed', 'failed')),
  proposal_id uuid REFERENCES card_facet_proposals(id),
  error text CHECK (length(error) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, actor_id, request_key),
  CHECK ((status = 'generating' AND proposal_id IS NULL AND error IS NULL) OR
         (status = 'completed' AND proposal_id IS NOT NULL AND error IS NULL) OR
         (status = 'failed' AND proposal_id IS NULL AND error IS NOT NULL))
);
