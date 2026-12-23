import type { DatabasePort } from '../database-port';
export function queueWorkspaceRevision(db: DatabasePort, cardId: string, userId: string, revision: number) {
  return db.query<{ id: string }>(
    `WITH eligible AS MATERIALIZED (
      SELECT c.id,c.card_revision,development_facet.revision AS development_facet_revision FROM cards c
      JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      JOIN codex_autorun_preferences pref ON pref.user_id=$2 AND pref.enabled
      JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
      WHERE c.id=$1 AND c.card_revision=$3 AND c.archived_at IS NULL AND l.archived_at IS NULL
        AND b.closed_at IS NULL AND b.project_environment_id IS NOT NULL AND c.kind IN ('normal','template')
        AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
      FOR UPDATE OF c FOR SHARE OF development_facet
    ) INSERT INTO codex_autorun_queue(user_id,card_id,card_revision,development_facet_revision,development_facet_captured_at)
      SELECT $2,id,card_revision,development_facet_revision,now() FROM eligible ON CONFLICT(user_id,card_id,card_revision) DO NOTHING RETURNING id`,
    [cardId, userId, revision],
  );
}
