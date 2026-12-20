import type {DatabasePort} from './database-port';
import type {CardContextReader,CardContextReference} from './ports/card-context-reader';
export type {CardContextReference} from './ports/card-context-reader';
export {cardContextsPrompt} from './application/card-context-material';

// Primary-parent inheritance is computed at read time: changing the parent does
// not rewrite manually selected contexts. Ancestor context references are deduplicated.
export async function linkedCardContexts(db:Pick<DatabasePort,'query'>,cardId:string,userId:string,authorizedBoardId:string|null=null){
  return db.query<CardContextReference>(`WITH RECURSIVE lineage(id,depth,path,board_id) AS (
    SELECT c.id,0,ARRAY[c.id],l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1
    UNION ALL SELECT p.parent_card_id,a.depth+1,a.path||p.parent_card_id,a.board_id
      FROM lineage a JOIN structured_view_parents p ON p.card_id=a.id
      JOIN cards c ON c.id=p.parent_card_id JOIN lists l ON l.id=c.list_id
      WHERE NOT p.parent_card_id=ANY(a.path) AND l.board_id=a.board_id
      AND c.archived_at IS NULL AND l.archived_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
  ), context_refs AS (
    SELECT id AS context_id,depth,0 AS position,true AS inherited FROM lineage WHERE depth>0
    UNION ALL SELECT ref.context_card_id,a.depth,ref.position,a.depth>0 FROM lineage a JOIN card_contexts ref ON ref.card_id=a.id
  ) SELECT c.id,c.title,c.description,c.url_token,c.card_revision,b.workspace_id,bool_and(ref.inherited) AS inherited
    FROM context_refs ref JOIN cards c ON c.id=ref.context_id JOIN lists l ON l.id=c.list_id
    JOIN boards b ON b.id=l.board_id LEFT JOIN authorized_board_members m ON m.board_id=b.id AND m.user_id=$2
    WHERE (m.user_id IS NOT NULL OR (b.id=$3 AND EXISTS(SELECT 1 FROM record_card_links rc WHERE rc.board_id=b.id))) AND c.id<>$1 AND l.board_id=(SELECT board_id FROM lineage WHERE depth=0)
      AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
    GROUP BY c.id,b.workspace_id ORDER BY bool_and(ref.inherited),min(ref.depth),min(ref.position) FILTER(WHERE NOT ref.inherited),min(ref.position),c.id`,[cardId,userId,authorizedBoardId]);
}

export function createCardContextReader(db:Pick<DatabasePort,'query'|'one'>):CardContextReader {
  return {
    linked:(cardId,userId,authorizedBoardId)=>linkedCardContexts(db,cardId,userId,authorizedBoardId),
    configured:(cardId,userId)=>db.one<CardContextReference>(`SELECT c.id,c.title,c.description,c.url_token,c.card_revision,b.workspace_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN authorized_board_members m ON m.board_id=b.id WHERE c.id=$1 AND m.user_id=$2 AND b.closed_at IS NULL AND c.archived_at IS NULL AND l.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[cardId,userId]),
    revalidate:(cardId,userId)=>db.one<Pick<CardContextReference,'id'|'title'|'description'|'card_revision'>>(`SELECT c.id,c.title,c.description,c.card_revision FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN authorized_board_members m ON m.board_id=b.id WHERE c.id=$1 AND m.user_id=$2 AND b.closed_at IS NULL AND c.archived_at IS NULL AND l.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[cardId,userId]),
  };
}
