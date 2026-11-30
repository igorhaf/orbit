import type { PoolClient } from 'pg';

export type WebhookEventResource = {
  id: string;
  workspace_id: string;
  plugin_id: string;
  kind: string;
  state: string;
  revision: number;
};

const webhookEventTypePattern = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/;

/** Atomically inserts a PII-free event and its matching deliveries on the caller's transaction client. */
export async function enqueueWebhookEvent(
  client: Pick<PoolClient, 'query'>,
  resource: WebhookEventResource,
  eventType: string,
  eventVersion = 1,
) {
  if (!webhookEventTypePattern.test(eventType) || !Number.isInteger(eventVersion) || eventVersion < 1)
    throw new Error('Contrato de webhook inválido.');

  await client.query(
    `WITH matching_subscriptions AS MATERIALIZED (
       SELECT id FROM webhook_subscriptions
       WHERE workspace_id=$1 AND active AND $7=ANY(event_types)
     ), inserted_event AS (
       INSERT INTO webhook_events(workspace_id,record_id,plugin_id,kind,state,revision,event_type,event_version)
       SELECT $1,$2,$3,$4,$5,$6,$7,$8
       WHERE EXISTS (SELECT 1 FROM matching_subscriptions)
       ON CONFLICT(workspace_id,record_id,revision,event_type) DO NOTHING
       RETURNING id
     )
     INSERT INTO webhook_deliveries(subscription_id,event_id)
     SELECT subscriptions.id,events.id
     FROM matching_subscriptions AS subscriptions CROSS JOIN inserted_event AS events
     ON CONFLICT(subscription_id,event_id) DO NOTHING`,
    [resource.workspace_id, resource.id, resource.plugin_id, resource.kind, resource.state, resource.revision, eventType, eventVersion],
  );
}
