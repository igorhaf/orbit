export type CardsBoardCopyTransaction={
  query(sql:string,args?:unknown[]):Promise<{rows:Array<Record<string,unknown>>}>;
};
type SourceBoard=Record<string,unknown>;
type BoardRow=Record<string,unknown>&{id:string};

/** Copy generic board content inside the caller's transaction; host policy/audit and specialized card-content adapter stay outside. */
export async function copyBoardWithCardsPlugin(
  tx:CardsBoardCopyTransaction,
  input:{boardId:string;ownerId:string;title:string;source:SourceBoard;copyCardContent:(sourceCardId:string,targetCardId:string)=>Promise<void>},
):Promise<BoardRow>{
  const {boardId,ownerId,title,source}=input;
  const insert=source.project_environment_id===undefined
    ? await tx.query(`INSERT INTO boards(title,background,description,owner_id,workspace_id) VALUES($1,$2,$3,$4,$5) RETURNING *`,[title,source.background,source.description,ownerId,source.workspace_id])
    : await tx.query(`INSERT INTO boards(title,background,description,owner_id,workspace_id,project_environment_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,[title,source.background,source.description,ownerId,source.workspace_id,source.project_environment_id]);
  const copy=insert.rows[0];
  if(!copy)throw new Error('Board copy insert returned no row.');
  const copyId=String(copy.id);
  await tx.query('INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,$3)',[copyId,ownerId,'owner']);
  await tx.query('INSERT INTO board_media(board_id,mime_type,data) SELECT $1,mime_type,data FROM board_media WHERE board_id=$2',[copyId,boardId]);
  const labelMap=new Map<string,string>();
  const labels=await tx.query('SELECT id,name,color FROM labels WHERE board_id=$1',[boardId]);
  for(const label of labels.rows){
    const result=await tx.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[copyId,label.name,label.color]);
    const newLabel=result.rows[0];if(!newLabel)throw new Error('Board label copy insert returned no row.');
    labelMap.set(String(label.id),String(newLabel.id));
  }
  const cardMap=new Map<string,string>();
  const lists=await tx.query('SELECT id,title,position,color,collapsed FROM lists WHERE board_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[boardId]);
  for(const list of lists.rows){
    const result=await tx.query('INSERT INTO lists(board_id,title,position,color,collapsed) VALUES($1,$2,$3,$4,$5) RETURNING id',[copyId,list.title,list.position,list.color,list.collapsed]);
    const newList=result.rows[0];if(!newList)throw new Error('List copy insert returned no row.');
    const newListId=String(newList.id);
    const cards=await tx.query('SELECT * FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[list.id]);
    for(const card of cards.rows){
      const result=await tx.query(`INSERT INTO cards(list_id,title,description,position,start_date,due_date,reminder_minutes,recurrence,completed,kind,target_board_id,link_url,mirror_source_id,mirror_expanded)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,[newListId,card.title,card.description,card.position,card.start_date,card.due_date,card.reminder_minutes,card.recurrence,false,card.kind,card.target_board_id,card.link_url,card.mirror_source_id,card.mirror_expanded]);
      const newCard=result.rows[0];if(!newCard)throw new Error('Card copy insert returned no row.');
      const newCardId=String(newCard.id);cardMap.set(String(card.id),newCardId);
      const cardLabels=await tx.query('SELECT label_id FROM card_labels WHERE card_id=$1',[card.id]);
      for(const item of cardLabels.rows){const newLabelId=labelMap.get(String(item.label_id));if(!newLabelId)throw new Error('Board card label is missing from the copy map.');await tx.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2)',[newCardId,newLabelId]);}
      await input.copyCardContent(String(card.id),newCardId);
      await tx.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2',[newCardId,card.id]);
    }
  }
  for(const [oldId,newId] of cardMap){
    const old=(await tx.query('SELECT mirror_source_id FROM cards WHERE id=$1',[oldId])).rows[0]?.mirror_source_id;
    if(old&&cardMap.has(String(old)))await tx.query('UPDATE cards SET mirror_source_id=$2 WHERE id=$1',[newId,cardMap.get(String(old))]);
  }
  return copy as BoardRow;
}
