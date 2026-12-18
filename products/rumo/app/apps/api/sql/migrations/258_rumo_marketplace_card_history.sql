-- Local audit and negotiation notes for Marketplace Cards; no OLX side effects.
CREATE TABLE rumo_marketplace_card_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL,
  card_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('state_transition','offer','negotiation_note')),
  from_state text,
  to_state text,
  amount_cents integer CHECK (amount_cents IS NULL OR amount_cents >= 0),
  message text NOT NULL DEFAULT '' CHECK (length(message) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((event_type = 'state_transition' AND from_state IS NOT NULL AND to_state IS NOT NULL)
      OR (event_type = 'offer' AND amount_cents IS NOT NULL)
      OR (event_type = 'negotiation_note' AND length(message) > 0))
);
CREATE INDEX rumo_marketplace_card_history_listing_idx
  ON rumo_marketplace_card_history(owner_id, listing_id, created_at DESC);
