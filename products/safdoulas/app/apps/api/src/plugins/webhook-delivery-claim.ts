/** Atomically reclaims due deliveries and dead-letters crashed attempts at the retry ceiling. */
export const CLAIM_WEBHOOK_DELIVERIES_SQL = `
  WITH stale_exhausted AS (
    UPDATE webhook_deliveries
    SET status='dead_letter',last_error='ATTEMPTS_EXHAUSTED',updated_at=now()
    WHERE status='sending' AND updated_at<now()-interval '1 minute' AND attempt_count>=8
    RETURNING id
  ), due AS MATERIALIZED (
    SELECT d.id FROM webhook_deliveries d
    WHERE ((d.status='pending' AND d.available_at<=now() AND d.attempt_count<8)
        OR (d.status='sending' AND d.updated_at<now()-interval '1 minute' AND d.attempt_count<8))
    ORDER BY d.available_at LIMIT 20 FOR UPDATE OF d SKIP LOCKED
  )
  UPDATE webhook_deliveries d
  SET status='sending',attempt_count=d.attempt_count+1,updated_at=now()
  FROM due,webhook_subscriptions s,webhook_events e
  WHERE d.id=due.id AND s.id=d.subscription_id AND e.id=d.event_id AND s.active
  RETURNING d.id,d.subscription_id,d.attempt_count,s.endpoint,s.secret_ciphertext,e.id AS event_id,
    e.event_type,e.event_version,e.workspace_id,e.record_id,e.plugin_id,e.kind,e.state,e.revision,e.occurred_at`;
