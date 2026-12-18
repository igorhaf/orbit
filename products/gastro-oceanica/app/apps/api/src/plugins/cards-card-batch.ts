import type { CardsCardMutationTransaction } from './cards-card-mutation';

type CopyCard=Record<string,unknown>&{id:string;list_id:string;kind:string};
export type CopyCardsResult={ok:true;ids:string[]}|{ok:false;reason:'missing-source'|'missing-mirror'};
type MergeSource=Record<string,unknown>&{id:string;title:string;description?:string|null};

/** Copy cards and selected generic content within a host transaction. Access checks remain an injected host policy. */
export async function copyCardsWithCardsPlugin(
  tx:CardsCardMutationTransaction,
  input:{ids:string[];targetListId:string;targetBoardId:string;include:Record<string,unknown>;resolvePosition:(count:number)=>number;authorizeSourceList:(listId:string)=>Promise<void>;copyCardContent:(sourceCardId:string,targetCardId:string,includeChecklists:boolean)=>Promise<void>;copyLabels:(sourceCardId:string,targetCardId:string,targetBoardId:string)=>Promise<void>},
):Promise<CopyCardsResult>{
  await tx.query('SELECT id FROM lists WHERE id=$1 FOR UPDATE',[input.targetListId]);
  const current=(await tx.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[input.targetListId])).rows.map(row=>String(row.id));
  const position=input.resolvePosition(current.length);const copied:string[]=[];
  const enabled=(key:string)=>input.include[key]!==false;
  for(const id of input.ids){
    const source=(await tx.query('SELECT c.*,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND c.archived_at IS NULL',[id])).rows[0] as CopyCard|undefined;
    if(!source)return {ok:false,reason:'missing-source'};
    await input.authorizeSourceList(source.list_id);
    const card=(source.kind==='mirror'?(await tx.query('SELECT c.*,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND c.archived_at IS NULL',[source.mirror_source_id])).rows[0]:source) as CopyCard|undefined;
    if(!card)return {ok:false,reason:'missing-mirror'};
    await input.authorizeSourceList(card.list_id);
    const kind=card.kind==='template'?'normal':card.kind;
    const result=await tx.query(`INSERT INTO cards(list_id,title,description,position,start_date,due_date,reminder_minutes,recurrence,completed,kind,target_board_id,link_url)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,[input.targetListId,card.title,enabled('description')?card.description:'',current.length+copied.length,enabled('dates')?card.start_date:null,enabled('dates')?card.due_date:null,enabled('dates')?card.reminder_minutes:null,enabled('dates')?card.recurrence:null,false,kind,card.target_board_id,card.link_url]);
    const next=result.rows[0];if(!next)throw new Error('Card copy insert returned no row.');
    const nextId=String(next.id);copied.push(nextId);
    await input.copyCardContent(String(card.id),nextId,enabled('checklists'));
    if(enabled('labels'))await input.copyLabels(String(card.id),nextId,input.targetBoardId);
    if(enabled('members'))await tx.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,ca.user_id FROM card_assignees ca JOIN authorized_board_members bm ON bm.user_id=ca.user_id AND bm.board_id=$3 WHERE ca.card_id=$2',[nextId,card.id,input.targetBoardId]);
    if(input.include.comments===true)await tx.query('INSERT INTO comments(card_id,author_id,author_label,body,created_at) SELECT $1,author_id,author_label,body,created_at FROM comments WHERE card_id=$2',[nextId,card.id]);
  }
  current.splice(position,0,...copied);for(let i=0;i<current.length;i++)await tx.query('UPDATE cards SET position=$2 WHERE id=$1',[current[i],i]);
  return {ok:true,ids:copied};
}

export async function mergeCardsWithCardsPlugin(
  tx:CardsCardMutationTransaction,
  input:{userId:string;targetListId:string;targetBoardId:string;ids:string[];sources:MergeSource[];title:string;copyCardContent:(sourceCardId:string,targetCardId:string)=>Promise<void>;copyLabels:(sourceCardId:string,targetCardId:string,targetBoardId:string)=>Promise<void>},
):Promise<{id:string;card_id:string}>{
  const description=input.sources.map(row=>`## ${row.title}\n${row.description||''}`).join('\n\n');
  const inserted=await tx.query(`INSERT INTO cards(list_id,title,description,position) VALUES($1,$2,$3,(SELECT COALESCE(max(position)+1,0) FROM cards WHERE list_id=$1 AND archived_at IS NULL)) RETURNING id`,[input.targetListId,input.title,description]);
  const merged=inserted.rows[0];if(!merged)throw new Error('Merged card insert returned no row.');
  const cardId=String(merged.id);
  for(const source of input.sources){
    await input.copyCardContent(source.id,cardId);
    await input.copyLabels(source.id,cardId,input.targetBoardId);
    await tx.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2 ON CONFLICT DO NOTHING',[cardId,source.id]);
    await tx.query('UPDATE cards SET archived_at=now() WHERE id=$1',[source.id]);
  }
  const merge=(await tx.query('INSERT INTO card_merges(user_id,merged_card_id,source_ids) VALUES($1,$2,$3) RETURNING id',[input.userId,cardId,input.ids])).rows[0];
  if(!merge)throw new Error('Card merge ledger insert returned no row.');
  return {id:String(merge.id),card_id:cardId};
}

export async function undoCardMergeWithCardsPlugin(tx:CardsCardMutationTransaction,input:{mergeId:string;mergedCardId:string;sourceIds:string[]}):Promise<void>{
  await tx.query('UPDATE cards SET archived_at=NULL WHERE id=ANY($1::uuid[])',[input.sourceIds]);
  await tx.query('DELETE FROM cards WHERE id=$1',[input.mergedCardId]);
  await tx.query('UPDATE card_merges SET undone_at=now() WHERE id=$1',[input.mergeId]);
}
