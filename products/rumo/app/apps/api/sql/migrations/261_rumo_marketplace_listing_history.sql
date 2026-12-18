ALTER TABLE rumo_marketplace_card_history
  ADD COLUMN changes jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE rumo_marketplace_card_history
  DROP CONSTRAINT IF EXISTS rumo_marketplace_card_history_check,
  DROP CONSTRAINT IF EXISTS rumo_marketplace_card_history_event_type_check,
  ADD CONSTRAINT rumo_marketplace_card_history_event_type_check
    CHECK (event_type IN ('state_transition','offer','negotiation_note','listing_updated')),
  ADD CONSTRAINT rumo_marketplace_card_history_event_payload_check
    CHECK ((event_type = 'state_transition' AND from_state IS NOT NULL AND to_state IS NOT NULL)
        OR (event_type = 'offer' AND amount_cents IS NOT NULL)
        OR (event_type = 'negotiation_note' AND length(message) > 0)
        OR event_type = 'listing_updated'),
  ADD CONSTRAINT rumo_marketplace_card_history_changes_object_check
    CHECK (jsonb_typeof(changes) = 'object' AND octet_length(changes::text) <= 20000),
  ADD CONSTRAINT rumo_marketplace_card_history_listing_update_check
    CHECK (event_type <> 'listing_updated' OR changes <> '{}'::jsonb);
