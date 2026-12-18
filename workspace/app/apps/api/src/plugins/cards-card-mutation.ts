type CardRow=Record<string,unknown>&{id:string;list_id:string;board_id:string;kind:string};
export type CardsCardMutationTransaction={
  query(sql:string,args?:unknown[]):Promise<{rows:Array<Record<string,unknown>>;rowCount?:number|null}>;
};

export async function moveAllCardsWithCardsPlugin(tx:CardsCardMutationTransaction,sourceListId:string,targetListId:string):Promise<number>{
  const start=Number((await tx.query('SELECT COALESCE(max(position)+1,0) AS next FROM cards WHERE list_id=$1 AND archived_at IS NULL',[targetListId])).rows[0]?.next||0);
  const result=await tx.query(`WITH ordered AS (SELECT id,row_number() OVER (ORDER BY position,created_at)-1 AS offset FROM cards WHERE list_id=$1 AND archived_at IS NULL)
    UPDATE cards c SET list_id=$2,position=$3+ordered.offset,updated_at=now() FROM ordered WHERE c.id=ordered.id`,[sourceListId,targetListId,start]);
  return Number(result.rowCount||0);
}

export async function archiveAllCardsWithCardsPlugin(host:{query(sql:string,args?:unknown[]):Promise<{rowCount?:number|null}>},listId:string):Promise<number>{
  const result=await host.query('UPDATE cards SET archived_at=now() WHERE list_id=$1 AND archived_at IS NULL',[listId]);
  return Number(result.rowCount||0);
}

export async function getArchivedListsWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(host:{query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>},boardId:string):Promise<T[]>{
  return host.query<T>('SELECT l.id,l.title,l.color,l.archived_at,count(c.id)::int AS card_count FROM lists l LEFT JOIN cards c ON c.list_id=l.id WHERE l.board_id=$1 AND l.archived_at IS NOT NULL GROUP BY l.id ORDER BY l.archived_at DESC',[boardId]);
}

export async function setCardTemplateWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(host:{one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T|null>},cardId:string,template:boolean):Promise<T|null>{
  return host.one<T>('UPDATE cards SET kind=$2,updated_at=now() WHERE id=$1 RETURNING *',[cardId,template?'template':'normal']);
}

export async function createMirrorCardWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(
  tx:CardsCardMutationTransaction,input:{listId:string;title:string;sourceCardId:string;resolvePosition:(count:number)=>number},
):Promise<T>{
  await tx.query('SELECT id FROM lists WHERE id=$1 FOR UPDATE',[input.listId]);
  const order=(await tx.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[input.listId])).rows.map(row=>String(row.id));
  const position=input.resolvePosition(order.length);
  const inserted=await tx.query('INSERT INTO cards(list_id,title,position,kind,mirror_source_id) VALUES($1,$2,$3,$4,$5) RETURNING *',[input.listId,input.title,order.length,'mirror',input.sourceCardId]);
  const mirror=inserted.rows[0];if(!mirror)throw new Error('Mirror card insert returned no row.');
  const id=String(mirror.id);order.splice(position,0,id);for(let i=0;i<order.length;i++)await tx.query('UPDATE cards SET position=$2 WHERE id=$1',[order[i],i]);
  return mirror as T;
}

export async function sortCardsWithCardsPlugin(tx:CardsCardMutationTransaction,listId:string,mode:'title'|'due'|'newest'|'oldest'):Promise<void>{
  const sort={title:'title COLLATE "C" ASC',due:'due_date ASC NULLS LAST',newest:'created_at DESC',oldest:'created_at ASC'}[mode];
  const cards=(await tx.query(`SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY ${sort},id`,[listId])).rows;
  for(let i=0;i<cards.length;i++)await tx.query('UPDATE cards SET position=$2 WHERE id=$1',[cards[i].id,i]);
}

/** Move selected cards and keep cross-board labels, assignees, notifications and list ordering consistent. */
export async function moveCardsWithCardsPlugin(
  tx:CardsCardMutationTransaction,
  input:{ids:string[];targetListId:string;targetBoardId:string;resolvePosition:(count:number)=>number;validateSourceLists:(rows:CardRow[])=>Promise<void>;copyLabels:(cardId:string,targetBoardId:string)=>Promise<void>},
):Promise<{ids:string[];board_id:string}>{
  const rows=(await tx.query('SELECT c.id,c.list_id,c.kind,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=ANY($1::uuid[]) AND c.archived_at IS NULL',[input.ids])).rows as CardRow[];
  await input.validateSourceLists(rows);
  const destination=(await tx.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL AND id<>ALL($2::uuid[]) ORDER BY position,created_at',[input.targetListId,input.ids])).rows.map(row=>String(row.id));
  const position=input.resolvePosition(destination.length);
  for(const id of input.ids){
    const row=rows.find(item=>item.id===id)!;
    if(row.board_id!==input.targetBoardId&&row.kind!=='mirror'){
      await input.copyLabels(id,input.targetBoardId);
      await tx.query('DELETE FROM card_labels cl USING labels l WHERE cl.card_id=$1 AND cl.label_id=l.id AND l.board_id<>$2',[id,input.targetBoardId]);
      await tx.query('DELETE FROM card_assignees ca WHERE ca.card_id=$1 AND NOT EXISTS(SELECT 1 FROM authorized_board_members bm WHERE bm.board_id=$2 AND bm.user_id=ca.user_id)',[id,input.targetBoardId]);
      await tx.query('UPDATE notifications SET board_id=$2 WHERE card_id=$1',[id,input.targetBoardId]);
    }
    await tx.query('UPDATE cards SET list_id=$2,updated_at=now() WHERE id=$1',[id,input.targetListId]);
  }
  destination.splice(position,0,...input.ids);
  for(let i=0;i<destination.length;i++)await tx.query('UPDATE cards SET position=$2 WHERE id=$1',[destination[i],i]);
  for(const sourceList of new Set(rows.map(row=>row.list_id))){
    if(sourceList===input.targetListId)continue;
    const remaining=(await tx.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[sourceList])).rows;
    for(let i=0;i<remaining.length;i++)await tx.query('UPDATE cards SET position=$2 WHERE id=$1',[remaining[i].id,i]);
  }
  return {ids:input.ids,board_id:input.targetBoardId};
}

/** Permanently remove an archived card after cancelling queued work; return false while a run remains active. */
export async function deleteArchivedCardWithCardsPlugin(tx:CardsCardMutationTransaction,cardId:string):Promise<boolean>{
  await tx.query("UPDATE card_runs SET status='cancelled',error='Cartão excluído.',finished_at=now() WHERE card_id=$1 AND status='queued'",[cardId]);
  await tx.query("UPDATE card_ai_runs SET status='cancelled',error='Cartão excluído.',finished_at=now() WHERE card_id=$1 AND status IN ('queued','waiting_answer')",[cardId]);
  const active=await tx.query(`SELECT EXISTS(SELECT 1 FROM card_runs WHERE card_id=$1 AND status='running')
    OR EXISTS(SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status='running') AS active`,[cardId]);
  if(active.rows[0]?.active)return false;
  await tx.query('DELETE FROM cards WHERE id=$1',[cardId]);
  return true;
}
