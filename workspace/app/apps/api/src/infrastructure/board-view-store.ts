import type {DatabasePort} from '../database-port';
import type {SavedBoardFilter} from '../domain/board-view-policy';
import type {BoardParentTransaction,BoardViewLink,BoardViewPreference,BoardViewStore} from '../ports/board-views';

export class PostgresBoardViewStore implements BoardViewStore {
  constructor(private db:Pick<DatabasePort,'one'|'query'|'pool'>){}
  preference(board:string,user:string){return this.db.one<BoardViewPreference>('SELECT view_id,saved_filters FROM board_view_preferences WHERE user_id=$1 AND board_id=$2',[user,board]);}
  async savePreference(board:string,user:string,viewId:string,filters:SavedBoardFilter[]){
    await this.db.query('INSERT INTO board_view_preferences(user_id,board_id,view_id,saved_filters) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(user_id,board_id) DO UPDATE SET view_id=$3,saved_filters=$4::jsonb,updated_at=now()',[user,board,viewId,JSON.stringify(filters)]);
  }
  async parentTransaction<T>(board:string,operation:(transaction:BoardParentTransaction)=>Promise<T>){
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[board]);
      const result=await operation({
        availableCount:async ids=>(await client.query(`SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=ANY($1::uuid[]) AND l.board_id=$2 AND c.archived_at IS NULL AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[ids,board])).rows.length,
        createsCycle:async (parent,card)=>(await client.query(`WITH RECURSIVE ancestors(id) AS (SELECT $1::uuid UNION SELECT p.parent_card_id FROM structured_view_parents p JOIN ancestors a ON p.card_id=a.id) SELECT 1 FROM ancestors WHERE id=$2`,[parent,card])).rows.length>0,
        write:async (card,parent)=>{
          if(parent)await client.query('INSERT INTO structured_view_parents(card_id,parent_card_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET parent_card_id=$2,updated_at=now()',[card,parent]);
          else await client.query('DELETE FROM structured_view_parents WHERE card_id=$1',[card]);
        },
      });
      await client.query('COMMIT');return result;
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  contextLinks(board:string){return this.db.query<BoardViewLink>(`SELECT ref.card_id AS "cardId",ref.context_card_id AS "contextId",ref.position
      FROM card_contexts ref JOIN cards c ON c.id=ref.card_id JOIN lists l ON l.id=c.list_id
      JOIN cards context ON context.id=ref.context_card_id JOIN lists cl ON cl.id=context.list_id
      WHERE l.board_id=$1 AND cl.board_id=$1 AND c.archived_at IS NULL AND context.archived_at IS NULL
      AND l.archived_at IS NULL AND cl.archived_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id IN(c.id,context.id))
      ORDER BY ref.position,ref.card_id,ref.context_card_id`,[board]);}
  parents(board:string){return this.db.query<BoardViewLink>(`SELECT p.card_id AS "cardId",p.parent_card_id AS "contextId",0 AS position
      FROM structured_view_parents p JOIN cards c ON c.id=p.card_id JOIN lists l ON l.id=c.list_id
      JOIN cards parent ON parent.id=p.parent_card_id JOIN lists pl ON pl.id=parent.list_id
      WHERE l.board_id=$1 AND pl.board_id=$1 AND c.archived_at IS NULL AND parent.archived_at IS NULL
      AND l.archived_at IS NULL AND pl.archived_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id IN(c.id,parent.id))`,[board]);}
}
