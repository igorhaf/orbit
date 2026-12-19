import type { Db } from './db';
import type {ConnectionWindowMetric} from './product-observability-contract';
import { productNativeSnapshot, type SourceEvent, type SourceFilters, type SourceMetric } from './product-native-observability';

/** Rumo-owned metadata extension. The shared product source stays independent of OLX. */
export async function rumoNativeSnapshot(db: Db, filters: SourceFilters): Promise<{ events: SourceEvent[]; metrics: SourceMetric[]; connections: ConnectionWindowMetric[]; modelCostReceipts:unknown[] }> {
  const base = await productNativeSnapshot(db, 'rumo', filters);
  if (filters.component && filters.component !== 'marketplace' || filters.agent || filters.model || filters.operationMode && filters.operationMode !== 'unknown' || filters.subsystem && filters.subsystem !== 'marketplace') return base;

  const { cardId = null, runId = null, hours,cardScope=null } = filters;
  const rows = await db.query<{ events: SourceEvent[]; metrics: SourceMetric[] }>(`
    WITH filtered AS MATERIALIZED (
      SELECT ('rumo_marketplace:' || e.id)::text AS id, 'marketplace'::text AS component,
        ('olx_' || o.kind)::text AS phase, e.state AS status,
        link.card_id, o.id AS run_id, COALESCE(card.ai_project_id, board.ai_default_project_id) AS project_id,
        NULL::integer AS card_revision,
        NULL::text AS agent, NULL::text AS model, NULL::text AS effort,
        e.created_at AS observed_at, NULL::integer AS duration_ms,
        NULL::integer AS attempt, NULL::integer AS exit_code, NULL::uuid AS step_id,
        'rumo'::text AS product
      FROM rumo_sale_operation_events e
      JOIN rumo_sale_operations o ON o.id = e.operation_id
      LEFT JOIN rumo_marketplace_card_links link ON link.listing_id = o.listing_id AND link.owner_id = o.owner_id
      LEFT JOIN cards card ON card.id = link.card_id
      LEFT JOIN lists list ON list.id = card.list_id
      LEFT JOIN boards board ON board.id = list.board_id
      WHERE e.created_at >= now() - ($3::int * interval '1 hour')
        AND ($1::uuid IS NULL OR link.card_id = $1::uuid)
        AND ($4::uuid[] IS NULL OR link.card_id=ANY($4::uuid[]))
        AND ($2::uuid IS NULL OR o.id = $2::uuid)
      UNION ALL
      SELECT ('rumo_marketplace_chat:' || e.id)::text, 'marketplace'::text,
        ('olx_chat_' || e.direction)::text, e.state,
        link.card_id, NULL::uuid, COALESCE(card.ai_project_id, board.ai_default_project_id),
        NULL::integer, NULL::text, NULL::text, NULL::text,
        e.created_at, NULL::integer, NULL::integer, NULL::integer, NULL::uuid,
        'rumo'::text
      FROM rumo_olx_message_events e
      JOIN rumo_olx_messages message ON message.id = e.message_id
      JOIN rumo_olx_conversations conversation ON conversation.id = message.conversation_id AND conversation.owner_id = message.owner_id
      LEFT JOIN rumo_marketplace_card_links link ON link.listing_id = conversation.listing_id AND link.owner_id = conversation.owner_id
      LEFT JOIN cards card ON card.id = link.card_id
      LEFT JOIN lists list ON list.id = card.list_id
      LEFT JOIN boards board ON board.id = list.board_id
      WHERE e.created_at >= now() - ($3::int * interval '1 hour')
        AND ($1::uuid IS NULL OR link.card_id = $1::uuid)
        AND ($4::uuid[] IS NULL OR link.card_id=ANY($4::uuid[]))
        AND $2::uuid IS NULL
    ),
    recent AS (SELECT * FROM filtered ORDER BY observed_at DESC, id DESC LIMIT 100),
    bucketed AS (
      SELECT product, component, date_trunc(CASE WHEN $3::int <= 24 THEN 'hour' ELSE 'day' END, observed_at) AS bucket,
        count(*)::int AS events,
        count(*) FILTER (WHERE status IN ('failed', 'intervention', 'inconclusive'))::int AS failures,
        0::int AS "knownDurations", NULL::int AS "averageDurationMs"
      FROM filtered GROUP BY product, component, bucket
    )
    SELECT (SELECT COALESCE(jsonb_agg(to_jsonb(recent) ORDER BY observed_at DESC, id DESC), '[]'::jsonb) FROM recent) AS events,
      (SELECT COALESCE(jsonb_agg(to_jsonb(bucketed) ORDER BY bucket, product, component), '[]'::jsonb) FROM bucketed) AS metrics
  `, [cardId, runId, hours,cardScope]);
  const extra = rows[0] ?? { events: [], metrics: [] };
  return {
    events: [...base.events, ...extra.events].sort((a, b) => Date.parse(String(b.observed_at)) - Date.parse(String(a.observed_at)) || b.id.localeCompare(a.id)).slice(0, 100),
    metrics: [...base.metrics, ...extra.metrics],
    connections: base.connections,
    modelCostReceipts: base.modelCostReceipts,
    ...(base.runtimeResource?{runtimeResource:base.runtimeResource}:{}),
  };
}
