CREATE TABLE rumo_olx_conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 listing_id uuid NOT NULL, external_id text NOT NULL CHECK(length(external_id) BETWEEN 1 AND 256),
 counterpart text, last_read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(listing_id,owner_id) REFERENCES rumo_sale_listings(id,owner_id) ON DELETE CASCADE, UNIQUE(owner_id,external_id), UNIQUE(id,owner_id)
);
CREATE TABLE rumo_olx_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, conversation_id uuid NOT NULL,
 external_id text, direction text NOT NULL CHECK(direction IN ('incoming','outgoing')),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 10000),
 status text NOT NULL CHECK(status IN ('received','draft','queued','sent','failed','inconclusive')),
 external_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(conversation_id,owner_id) REFERENCES rumo_olx_conversations(id,owner_id) ON DELETE CASCADE,
 UNIQUE(conversation_id,external_id)
);
CREATE INDEX rumo_olx_conversations_owner_idx ON rumo_olx_conversations(owner_id,updated_at DESC);
CREATE INDEX rumo_olx_messages_owner_idx ON rumo_olx_messages(owner_id,conversation_id,created_at);
