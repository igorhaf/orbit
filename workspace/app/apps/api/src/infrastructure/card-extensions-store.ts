import type {PoolClient} from 'pg';
import type {Db} from '../db';
import {linkedCardContexts} from '../card-contexts';
import {extensionPosition,normalizedChecklistText} from '../domain/card-extensions';
import type {CardExtensionStore,ChecklistRow,ItemRow,CustomFieldInput,CustomFieldRow,ExtensionReject,ExtensionRow} from '../ports/card-extensions';

export class PostgresCardExtensionStore implements CardExtensionStore {
  constructor(private readonly db:Db,private readonly bad:ExtensionReject){}
  private async tx<T>(operation:(client:PoolClient)=>Promise<T>){
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(client);await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
  private async lockCard(client:PoolClient,cardId:string){await client.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[cardId]);}
  kind(cardId:string){return this.db.one<{kind:string}>('SELECT kind FROM cards WHERE id=$1',[cardId]);}
  checklist(id:string){return this.db.one<ChecklistRow>('SELECT cl.* FROM checklists cl WHERE cl.id=$1',[id]);}
  item(id:string){return this.db.one<ItemRow>('SELECT ci.* FROM checklist_items ci WHERE ci.id=$1',[id]);}
  async details(cardId:string,boardId:string){
    const [checklists,items,values]=await Promise.all([
      this.db.query<ChecklistRow>('SELECT * FROM checklists WHERE card_id=$1 ORDER BY position,id',[cardId]),
      this.db.query<ItemRow>('SELECT ci.id,ci.card_id,ci.checklist_id,ci.text,ci.completed,ci.position,ci.due_date FROM checklist_items ci WHERE ci.card_id=$1 ORDER BY ci.position,ci.id',[cardId]),
      this.db.query<{field_id:string;value:unknown}>('SELECT v.field_id,v.value FROM card_custom_values v JOIN custom_fields f ON f.id=v.field_id WHERE v.card_id=$1 AND f.board_id=$2',[cardId,boardId]),
    ]);
    return {checklists,items,values};
  }
  catalog(boardId:string){return this.db.query<ExtensionRow>(`SELECT cl.id,cl.title,c.title AS card_title FROM checklists cl JOIN cards c ON c.id=cl.card_id JOIN lists l ON l.id=c.list_id WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.archived_at IS NULL ORDER BY c.title,cl.position`,[boardId]);}
  createChecklist(cardId:string,title:string,source:string|null){
    return this.tx(async client=>{
      await this.lockCard(client,cardId);
      const existing=(await client.query<ChecklistRow>('SELECT * FROM checklists WHERE card_id=$1 ORDER BY position,id LIMIT 1',[cardId])).rows[0];
      if(existing)return {group:existing,created:false};
      const group=(await client.query<ChecklistRow>('INSERT INTO checklists(card_id,title,position) VALUES($1,$2,COALESCE((SELECT max(position)+1 FROM checklists WHERE card_id=$1),0)) RETURNING *',[cardId,title])).rows[0];
      if(source)await client.query(`INSERT INTO checklist_items(card_id,checklist_id,text,completed,position,due_date)
        SELECT $1,$2,text,completed,position,due_date FROM checklist_items WHERE checklist_id=$3 ORDER BY position`,[cardId,group.id,source]);
      return {group,created:true};
    });
  }
  updateChecklist(group:ChecklistRow,title:string,position:unknown){
    return this.tx(async client=>{
      await this.lockCard(client,group.card_id);
      if(position!==undefined){
        const rows=(await client.query('SELECT id FROM checklists WHERE card_id=$1 ORDER BY position,id',[group.card_id])).rows.map(row=>row.id as string);
        const target=extensionPosition(position,rows.length,false,this.bad),current=rows.indexOf(group.id);
        if(current<0)return this.bad('Checklist não encontrado.',404);
        rows.splice(current,1);rows.splice(target,0,group.id);
        await client.query('UPDATE checklists c SET position=p.ordinality-1 FROM unnest($1::uuid[]) WITH ORDINALITY p(id,ordinality) WHERE c.id=p.id',[rows]);
      }
      return (await client.query<ExtensionRow>('UPDATE checklists SET title=$2 WHERE id=$1 RETURNING *',[group.id,title])).rows[0]||null;
    });
  }
  addItems(group:ChecklistRow,lines:string[]){
    return this.tx(async client=>{
      await this.lockCard(client,group.card_id);
      await client.query('SELECT id FROM checklists WHERE id=$1 FOR UPDATE',[group.id]);
      const offset=(await client.query('SELECT COALESCE(max(position)+1,0) AS next FROM checklist_items WHERE checklist_id=$1',[group.id])).rows[0].next;
      const created=await client.query<ItemRow>(`INSERT INTO checklist_items(card_id,checklist_id,text,position)
        SELECT $1,$2,line,$3::integer+ordinality-1 FROM unnest($4::text[]) WITH ORDINALITY AS items(line,ordinality) ORDER BY ordinality RETURNING *`,[group.card_id,group.id,Number(offset),lines]);
      return created.rows.sort((a,b)=>a.position-b.position);
    });
  }
  updateItem(item:ItemRow,changes:{title?:string;completed?:boolean;dueDate?:Date|null},target:string,position:unknown){
    return this.tx(async client=>{
      await this.lockCard(client,item.card_id);
      const current=(await client.query<ItemRow>('SELECT * FROM checklist_items WHERE id=$1 FOR UPDATE',[item.id])).rows[0];
      if(!current||current.card_id!==item.card_id||current.checklist_id!==item.checklist_id)return this.bad('O item de checklist foi alterado. Atualize a página.',409);
      if(position!==undefined||target!==item.checklist_id){
        const source=(await client.query('SELECT id FROM checklist_items WHERE checklist_id=$1 ORDER BY position,id',[item.checklist_id])).rows.map(row=>row.id as string).filter(value=>value!==item.id);
        const destination=target===item.checklist_id?source:(await client.query('SELECT id FROM checklist_items WHERE checklist_id=$1 ORDER BY position,id',[target])).rows.map(row=>row.id as string);
        const index=position===undefined?destination.length:extensionPosition(position,destination.length,true,this.bad);
        destination.splice(index,0,item.id);
        await client.query('UPDATE checklist_items SET checklist_id=$2 WHERE id=$1',[item.id,target]);
        if(target!==item.checklist_id&&source.length)await client.query('UPDATE checklist_items c SET position=p.ordinality-1 FROM unnest($1::uuid[]) WITH ORDINALITY p(id,ordinality) WHERE c.id=p.id',[source]);
        await client.query('UPDATE checklist_items c SET position=p.ordinality-1 FROM unnest($1::uuid[]) WITH ORDINALITY p(id,ordinality) WHERE c.id=p.id',[destination]);
      }
      return (await client.query<ItemRow>('UPDATE checklist_items SET text=$2,completed=$3,due_date=$4 WHERE id=$1 RETURNING *',[item.id,changes.title??current.text,changes.completed??current.completed,changes.dueDate===undefined?current.due_date:changes.dueDate])).rows[0]||null;
    });
  }
  async deleteItem(item:ItemRow){
    await this.tx(async client=>{
      await this.lockCard(client,item.card_id);
      const current=(await client.query<ItemRow>('SELECT * FROM checklist_items WHERE id=$1 FOR UPDATE',[item.id])).rows[0];
      if(!current||current.card_id!==item.card_id)return;
      await client.query('UPDATE ai_checklist_history SET excluded=true WHERE card_id=$1 AND normalized_text=$2',[item.card_id,normalizedChecklistText(current.text)]);
      await client.query('DELETE FROM checklist_items WHERE id=$1',[item.id]);
    });
  }
  linkedContexts(cardId:string,userId:string,boardId:string){return linkedCardContexts(this.db,cardId,userId,boardId);}
  candidateContexts(cardId:string,boardId:string){
    return this.db.query<ExtensionRow>(`SELECT c.id,c.title,c.url_token FROM cards c JOIN lists l ON l.id=c.list_id
      WHERE l.board_id=$1 AND c.id<>$2 AND c.archived_at IS NULL AND l.archived_at IS NULL
      AND c.kind IN ('normal','template') ORDER BY c.title,c.id`,[boardId,cardId]);
  }
  childContexts(cardId:string,boardId:string){
    return this.db.query<ExtensionRow>(`SELECT c.id,c.title,c.url_token FROM cards c JOIN lists l ON l.id=c.list_id
      WHERE c.id IN (SELECT card_id FROM card_contexts WHERE context_card_id=$2 UNION SELECT card_id FROM structured_view_parents WHERE parent_card_id=$2) AND l.board_id=$1 AND c.id<>$2
      AND c.archived_at IS NULL AND l.archived_at IS NULL AND c.kind IN ('normal','template')
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) ORDER BY c.title,c.id`,[boardId,cardId]);
  }
  async replaceContexts(cardId:string,boardId:string,ids:string[]){
    await this.tx(async client=>{
      await this.lockCard(client,cardId);
      const available=(await client.query(`SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id
        WHERE c.id=ANY($1::uuid[]) AND l.board_id=$2 AND c.archived_at IS NULL AND l.archived_at IS NULL AND c.kind IN ('normal','template')`,[ids,boardId])).rows;
      if(available.length!==ids.length)this.bad('Os contextos devem ser cartões disponíveis neste quadro.');
      await client.query('DELETE FROM card_contexts WHERE card_id=$1',[cardId]);
      if(ids.length)await client.query('INSERT INTO card_contexts(card_id,context_card_id,position) SELECT $1,id,ordinality-1 FROM unnest($2::uuid[]) WITH ORDINALITY p(id,ordinality)',[cardId,ids]);
      await client.query('UPDATE cards SET updated_at=now() WHERE id=$1',[cardId]);
    });
  }
  parentList(cardId:string){return this.db.one<{list_id:string}>('SELECT c.list_id FROM cards c WHERE c.id=$1',[cardId]);}
  destinationList(listId:string){return this.db.one<{board_id:string;archived_at:unknown}>('SELECT board_id,archived_at FROM lists WHERE id=$1',[listId]);}
  convert(item:ItemRow,listId:string,childData?:(data:unknown)=>unknown){
    return this.tx(async client=>{
      await this.lockCard(client,item.card_id);
      const locked=(await client.query<ItemRow>('SELECT * FROM checklist_items WHERE id=$1 FOR UPDATE',[item.id])).rows[0];
      if(!locked||locked.card_id!==item.card_id)this.bad('Este item já foi convertido ou removido.',409);
      const card=(await client.query<ExtensionRow&{title:string}>(`INSERT INTO cards(list_id,title,description,due_date,position) VALUES($1,$2,$3,$4,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1 AND archived_at IS NULL),0)) RETURNING *`,[listId,locked.text,locked.text,locked.due_date])).rows[0];
      await client.query('INSERT INTO card_plugin_layouts(card_id,plugin_ids,data,card_type_id) SELECT $1,plugin_ids,data,card_type_id FROM card_plugin_layouts WHERE card_id=$2 ON CONFLICT(card_id) DO UPDATE SET card_type_id=COALESCE(card_plugin_layouts.card_type_id,EXCLUDED.card_type_id)',[card.id,item.card_id]);
      if(childData){const copied=(await client.query('SELECT data FROM card_plugin_layouts WHERE card_id=$1',[card.id])).rows[0];if(copied)await client.query('UPDATE card_plugin_layouts SET data=$2::jsonb WHERE card_id=$1',[card.id,JSON.stringify(childData(copied.data))]);}
      await client.query('INSERT INTO structured_view_parents(card_id,parent_card_id) VALUES($1,$2)',[card.id,item.card_id]);
      await client.query('INSERT INTO card_labels(card_id,label_id) SELECT $1,label_id FROM card_labels WHERE card_id=$2 ON CONFLICT DO NOTHING',[card.id,item.card_id]);
      await client.query('UPDATE ai_checklist_history SET excluded=true WHERE card_id=$1 AND normalized_text=$2',[item.card_id,normalizedChecklistText(locked.text)]);
      await client.query('DELETE FROM checklist_items WHERE id=$1',[item.id]);
      return card;
    });
  }
  fields(boardId:string){return this.db.query<ExtensionRow>('SELECT * FROM custom_fields WHERE board_id=$1 ORDER BY position,id',[boardId]);}
  field(boardId:string,fieldId:string){return this.db.one<CustomFieldRow>('SELECT * FROM custom_fields WHERE id=$1 AND board_id=$2',[fieldId,boardId]);}
  async referenceFieldAllowed(boardId:string,field:CustomFieldInput){
    const policy=await this.db.one('SELECT reference_board_id FROM board_architecture_contracts WHERE board_id=$1',[boardId]);
    return !policy||Boolean(await this.db.one('SELECT id FROM custom_fields WHERE board_id=$1 AND name=$2 AND type=$3 AND options=$4::jsonb',[policy.reference_board_id,field.name,field.type,JSON.stringify(field.options)]));
  }
  createField(boardId:string,field:CustomFieldInput){return this.db.one<ExtensionRow>('INSERT INTO custom_fields(board_id,name,type,options,position,show_on_card) VALUES($1,$2,$3,$4,COALESCE((SELECT max(position)+1 FROM custom_fields WHERE board_id=$1),0),$5) RETURNING *',[boardId,field.name,field.type,JSON.stringify(field.options),field.show]);}
  updateField(boardId:string,fieldId:string,field:CustomFieldInput){
    return this.tx(async client=>{
      const updated=(await client.query<ExtensionRow>('UPDATE custom_fields SET name=$3,options=$4,show_on_card=$5 WHERE id=$1 AND board_id=$2 RETURNING *',[fieldId,boardId,field.name,JSON.stringify(field.options),field.show])).rows[0]||null;
      if(updated&&field.type==='dropdown')await client.query(`DELETE FROM card_custom_values WHERE field_id=$1 AND NOT (value #>> '{}')=ANY($2::text[])`,[fieldId,field.options]);
      return updated;
    });
  }
  async deleteField(boardId:string,fieldId:string){return Boolean(await this.db.one('DELETE FROM custom_fields WHERE id=$1 AND board_id=$2 RETURNING id',[fieldId,boardId]));}
  async deleteValue(cardId:string,fieldId:string){await this.db.query('DELETE FROM card_custom_values WHERE card_id=$1 AND field_id=$2',[cardId,fieldId]);}
  setValue(cardId:string,fieldId:string,value:unknown){return this.db.one<ExtensionRow>('INSERT INTO card_custom_values(card_id,field_id,value) VALUES($1,$2,$3) ON CONFLICT(card_id,field_id) DO UPDATE SET value=excluded.value RETURNING *',[cardId,fieldId,JSON.stringify(value)]);}
}
