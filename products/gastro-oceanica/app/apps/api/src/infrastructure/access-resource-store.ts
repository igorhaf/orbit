import type {Db} from '../db';
import type {AccessResourceStore} from '../ports/access-engine';

export class PostgresAccessResourceStore implements AccessResourceStore {
  constructor(private readonly db:Db){}
  owner(kind:string,key:string){
    const table=({vault:'vault_items',notebooks:'notebooks',projects:'ai_projects'} as Record<string,string>)[kind];
    if(!table)return Promise.resolve(null);
    return this.db.one<{owner_id:string}>(`SELECT owner_id FROM ${table} WHERE id=$1`,[key]);
  }
  restoredBoard(key:string){return this.db.one<{board_id:string}>('SELECT l.board_id FROM vault_items v JOIN cards c ON c.id=v.card_id JOIN lists l ON l.id=c.list_id WHERE v.id=$1',[key]);}
  listBoard(key:string){return this.db.one<{board_id:string}>('SELECT board_id FROM lists WHERE id=$1',[key]);}
  relatedBoard(kind:string,key:string){
    if(kind==='lists')return this.listBoard(key);
    const tables:Record<string,string>={cards:'cards',comments:'comments',checklist:'checklist_items',checklists:'checklists','checklist-items':'checklist_items','card-attachments':'attachments','comment-attachments':'comment_attachments'};
    const table=tables[kind];if(!table)return Promise.resolve(null);
    const expression=kind==='cards'?'r.list_id':'c.list_id';
    return this.db.one<{board_id:string}>(`SELECT l.board_id FROM ${table} r ${kind==='cards'?'':kind==='comment-attachments'?'JOIN comments cm ON cm.id=r.comment_id JOIN cards c ON c.id=cm.card_id':'JOIN cards c ON c.id=r.card_id'} JOIN lists l ON l.id=${expression} WHERE r.id=$1`,[key]);
  }
}
