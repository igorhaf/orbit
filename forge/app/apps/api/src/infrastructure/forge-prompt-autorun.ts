import type { DatabasePort } from '../database-port';
import { randomUUID } from 'node:crypto';
export function autorunPreferences(db: DatabasePort, userId: string) {
  return db.one<{ preferences: Record<string, unknown> }>('SELECT preferences FROM users WHERE id=$1', [userId]);
}
export async function recordAutorunFailure(
  db: DatabasePort,
  userId: string,
  cardId: string,
  revision: number,
  reason: string,
) {
  const card = await db.one<{ board_id: string; project_id: string | null }>(
    'SELECT l.board_id,COALESCE(c.ai_project_id,b.ai_default_project_id) AS project_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1',
    [cardId],
  );
  if (card)
    await db.query(
      `INSERT INTO ai_activity_events(id,actor_id,kind,title,project_id,card_id,status,content,source_ref)
        VALUES($1,$2,'card','Autorun não entrou na fila',$3,$4,'error',$5,$6)
        ON CONFLICT(actor_id,source_ref) WHERE source_ref IS NOT NULL DO UPDATE SET status='error',content=EXCLUDED.content,updated_at=now()`,
      [randomUUID(), userId, card.project_id, cardId, reason, `autorun:${cardId}:${revision}`],
    );
}
