import type {DatabasePort} from '../database-port';
import type {PoolClient} from 'pg';
import type {LabelCardState,ExclusiveLabelTransaction,LabelStore,LabelToggleTransaction} from '../ports/labels';

export class PostgresLabelStore implements LabelStore {
  constructor(private db:Pick<DatabasePort,'one'|'pool'>){}
  async board(boardId:string,userId:string){
    const row=await this.db.one<{closed_at:Date|null}>('SELECT b.closed_at FROM authorized_board_members bm JOIN boards b ON b.id=bm.board_id WHERE bm.board_id=$1 AND bm.user_id=$2',[boardId,userId]);
    // The host's AccessGuard applies board access and profile simulation before this fallback.
    return row||await this.db.one<{closed_at:Date|null}>('SELECT closed_at FROM boards WHERE id=$1',[boardId]);
  }
  create(boardId:string,name:string,color:string){return this.db.one('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING *',[boardId,name,color]);}
  update(boardId:string,labelId:string,name:string|null,color:string|null){return this.db.one('UPDATE labels SET name=COALESCE($3,name),color=COALESCE($4,color) WHERE id=$1 AND board_id=$2 RETURNING *',[labelId,boardId,name,color]);}
  async delete(boardId:string,labelId:string){return Boolean(await this.db.one('DELETE FROM labels WHERE id=$1 AND board_id=$2 RETURNING id',[labelId,boardId]));}
  private async transaction<T>(operation:(client:PoolClient)=>Promise<T>,preserveError=false){
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(client);await client.query('COMMIT');return result;}
    catch(error){const rollback=client.query('ROLLBACK');if(preserveError)await rollback.catch(()=>undefined);else await rollback;throw error;}
    finally{client.release()}
  }
  toggleTransaction<T>(operation:(tx:LabelToggleTransaction)=>Promise<T>){
    return this.transaction(client=>operation({
      lockCard:async (cardId,userId)=>(await client.query<LabelCardState>(`SELECT l.board_id,c.kind,c.archived_at,l.archived_at AS list_archived,b.closed_at
     FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
     JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$2
     WHERE c.id=$1 FOR UPDATE OF c`,[cardId,userId])).rows[0],
      labelExists:async (labelId,boardId)=>Boolean((await client.query('SELECT id FROM labels WHERE id=$1 AND board_id=$2',[labelId,boardId])).rows[0]),
      selected:async (cardId,labelId)=>Boolean((await client.query('SELECT 1 FROM card_labels WHERE card_id=$1 AND label_id=$2',[cardId,labelId])).rows[0]),
      setSelected:async (cardId,labelId,selected)=>{
        if(selected)await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT (card_id,label_id) DO NOTHING',[cardId,labelId]);
        else await client.query('DELETE FROM card_labels WHERE card_id=$1 AND label_id=$2',[cardId,labelId]);
      },
    }));
  }
  exclusiveLabelTransaction<T>(operation:(tx:ExclusiveLabelTransaction)=>Promise<T>){
    return this.transaction(client=>operation({
      lockCard:async (cardId,boardId)=>Boolean((await client.query('SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND l.board_id=$2 FOR UPDATE OF c',[cardId,boardId])).rows[0]),
      clearLabels:async (cardId,boardId,names)=>{await client.query('DELETE FROM card_labels cl USING labels label WHERE cl.label_id=label.id AND cl.card_id=$1 AND label.board_id=$2 AND label.name=ANY($3::text[])',[cardId,boardId,names])},
      findOrCreateLabel:async (boardId,name,color)=>{
        let label=(await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[boardId,name,color])).rows[0];
        if(!label)label=(await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[boardId,name,color])).rows[0];
        return label.id;
      },
      attach:async (cardId,labelId)=>{await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[cardId,labelId])},
    }),true);
  }
}
