import type { DatabasePort } from '../database-port';
import type { PromptChecklistRow, PromptConversationRow } from '../plugins/prompts/card-prompt-material';

type Scope = { context: { write_scope?: string[] }; permissions: string[] };
type Selection = { skills: string[]; agent: string | null };
type ImageRow = { name: string; mime_type: string; data: Buffer };

// Both projections must describe the same row version. Never cache between checks.
export async function configuration(db: Pick<DatabasePort, 'one'>, cardId: string) {
  const row = await db.one<Selection & Scope>(
    'SELECT skills,agent,context,permissions FROM card_execution_configs WHERE card_id=$1',
    [cardId],
  );
  return {
    skillConfig: row ? { skills: row.skills, agent: row.agent } : null,
    configured: row ? { context: row.context, permissions: row.permissions } : null,
  };
}
export function scope(db: Pick<DatabasePort, 'one'>, cardId: string) {
  return db.one<Scope>('SELECT context,permissions FROM card_execution_configs WHERE card_id=$1', [cardId]);
}
export function checklists(db: Pick<DatabasePort, 'query'>, cardId: string) {
  return db.query<PromptChecklistRow>(
    `SELECT cl.title AS checklist_title,ci.text AS item_text,ci.completed
       FROM checklists cl LEFT JOIN checklist_items ci ON ci.checklist_id=cl.id
       WHERE cl.card_id=$1 ORDER BY cl.position,cl.id,ci.position,ci.id`,
    [cardId],
  );
}
export function conversation(db: Pick<DatabasePort, 'query'>, cardId: string) {
  return db.query<PromptConversationRow>(
    `SELECT COALESCE(c.author_label,u.name) AS author_name,c.body
       FROM comments c JOIN users u ON u.id=c.author_id
       WHERE c.card_id=$1 ORDER BY c.created_at ASC,c.id ASC`,
    [cardId],
  );
}
export async function images(db: Pick<DatabasePort, 'query'>, commentId: string) {
  const rows = await db.query<ImageRow>(
    "SELECT name,mime_type,data FROM comment_attachments WHERE comment_id=$1 AND kind='file' AND mime_type IN ('image/png','image/jpeg','image/webp','image/gif','image/avif') AND data IS NOT NULL ORDER BY created_at,id LIMIT 10",
    [commentId],
  );
  return rows.map((row) => ({ name: row.name, mimeType: row.mime_type, data: row.data }));
}
