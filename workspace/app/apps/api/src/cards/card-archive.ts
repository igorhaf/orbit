import type { Db } from '../db';

export async function setCardArchived(db: Pick<Db, 'query'>, id: string, archived: boolean, expectedRevision?: number): Promise<boolean> {
  const sql = archived
    ? 'UPDATE cards SET archived_at=now(),updated_at=now() WHERE id=$1 AND ($2::integer IS NULL OR card_revision=$2) RETURNING id'
    : 'UPDATE cards SET archived_at=NULL,updated_at=now() WHERE id=$1 AND archived_at IS NOT NULL AND ($2::integer IS NULL OR card_revision=$2) RETURNING id';
  return (await db.query(sql, [id, expectedRevision ?? null])).length > 0;
}
