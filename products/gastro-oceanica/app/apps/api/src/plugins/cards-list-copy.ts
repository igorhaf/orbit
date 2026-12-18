export type CardsListCopyTransaction={query(sql:string,args?:unknown[]):Promise<{rows:Array<Record<string,unknown>>}>};

/** Copy an active list and its active cards within the host transaction, using a host adapter for card-specific content. */
export async function copyListWithCardsPlugin(
  tx:CardsListCopyTransaction,
  input:{listId:string;targetBoardId:string;title:string;resolvePosition:(count:number)=>number;copyCardContent:(sourceCardId:string,targetCardId:string)=>Promise<void>},
):Promise<{copy:Record<string,unknown>;sourceTitle:string}|null>{
  const {listId,targetBoardId,title}=input;
  await tx.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[targetBoardId]);
  const source=(await tx.query('SELECT * FROM lists WHERE id=$1 AND archived_at IS NULL',[listId])).rows[0];
  if(!source)return null;
  const count=Number((await tx.query('SELECT count(*)::int AS count FROM lists WHERE board_id=$1 AND archived_at IS NULL',[targetBoardId])).rows[0]?.count||0);
  const position=input.resolvePosition(count);
  const insert=await tx.query('INSERT INTO lists(board_id,title,position,color,collapsed) VALUES($1,$2,$3,$4,$5) RETURNING *',[targetBoardId,title,position,source.color,source.collapsed]);
  const copy=insert.rows[0];if(!copy)throw new Error('List copy insert returned no row.');
  const copyId=String(copy.id);
  const cards=(await tx.query('SELECT * FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[listId])).rows;
  const cardMap=new Map<string,string>();
  for(const card of cards){
    const result=await tx.query(`INSERT INTO cards(list_id,title,description,position,start_date,due_date,reminder_minutes,recurrence,completed,kind,target_board_id,link_url,mirror_source_id,mirror_expanded)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,[copyId,card.title,card.description,card.position,card.start_date,card.due_date,card.reminder_minutes,card.recurrence,false,card.kind,card.target_board_id,card.link_url,card.mirror_source_id,card.mirror_expanded]);
    const newCard=result.rows[0];if(!newCard)throw new Error('Card copy insert returned no row.');
    const newCardId=String(newCard.id);cardMap.set(String(card.id),newCardId);
    await input.copyCardContent(String(card.id),newCardId);
    await tx.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2',[newCardId,card.id]);
    const labels=(await tx.query('SELECT l.name,l.color FROM card_labels cl JOIN labels l ON l.id=cl.label_id WHERE cl.card_id=$1',[card.id])).rows;
    for(const label of labels){
      let target=(await tx.query('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[targetBoardId,label.name,label.color])).rows[0];
      if(!target)target=(await tx.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[targetBoardId,label.name,label.color])).rows[0];
      if(!target)throw new Error('Copied list label resolution returned no row.');
      await tx.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2)',[newCardId,target.id]);
    }
  }
  for(const [oldId,newId] of cardMap){
    const mirrorSource=(await tx.query('SELECT mirror_source_id FROM cards WHERE id=$1',[oldId])).rows[0]?.mirror_source_id;
    if(mirrorSource&&cardMap.has(String(mirrorSource)))await tx.query('UPDATE cards SET mirror_source_id=$2 WHERE id=$1',[newId,cardMap.get(String(mirrorSource))]);
  }
  if(position<count){
    const order=(await tx.query('SELECT id FROM lists WHERE board_id=$1 AND archived_at IS NULL AND id<>$2 ORDER BY position,created_at',[targetBoardId,copyId])).rows.map(row=>String(row.id));
    order.splice(position,0,copyId);for(let i=0;i<order.length;i++)await tx.query('UPDATE lists SET position=$2 WHERE id=$1',[order[i],i]);
  }
  return {copy,sourceTitle:String(source.title)};
}
