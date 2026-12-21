import type {Db} from '../db';
import type {AiCardAssistanceStore,ChecklistHistoryTransaction} from '../ports/ai-card-assistance';

export class PostgresAiCardAssistanceStore implements AiCardAssistanceStore {
  constructor(private readonly db:Db){}
  async isVaultCard(card:string){return Boolean(await this.db.one('SELECT card_id FROM vault_items WHERE card_id=$1',[card]));}
  card(card:string){return this.db.one('SELECT title,description FROM cards WHERE id=$1',[card]);}
  comments(card:string){return this.db.query('SELECT body FROM comments WHERE card_id=$1 ORDER BY created_at DESC LIMIT 20',[card]);}
  inboxProject(user:string){return this.db.one<{ai_default_project_id:string|null}>('SELECT b.ai_default_project_id FROM boards b WHERE b.owner_id=$1 AND b.is_inbox ORDER BY b.created_at LIMIT 1',[user]);}
  async withChecklistHistory<T>(card:string,operation:(tx:ChecklistHistoryTransaction)=>Promise<T>):Promise<T>{
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      // Serialize only the history comparison and insert, never the model call.
      await client.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[card]);
      const result=await operation({
        known:async()=>(await client.query<{text:string}>('SELECT text FROM ai_checklist_history WHERE card_id=$1 UNION SELECT ci.text FROM checklist_items ci WHERE ci.card_id=$1',[card])).rows,
        async append(entries){
          await client.query(`INSERT INTO ai_checklist_history(card_id,text,normalized_text)
            SELECT $1,item.text,item.normalized FROM unnest($2::text[],$3::text[]) WITH ORDINALITY AS item(text,normalized,ordinal) ORDER BY item.ordinal`,
            [card,entries.map(entry=>entry.text),entries.map(entry=>entry.normalized)]);
        },
      });
      await client.query('COMMIT');
      return result;
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
}
