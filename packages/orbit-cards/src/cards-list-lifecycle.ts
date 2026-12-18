export type CardsListLifecycleHost={
  query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>;
  one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T|null>;
};
export type CardsListMoveTransaction={query(sql:string,args?:unknown[]):Promise<{rows:Array<Record<string,unknown>>}>};

export async function archiveListWithCardsPlugin(host:CardsListLifecycleHost,listId:string):Promise<void>{
  await host.query('UPDATE lists SET archived_at=now() WHERE id=$1',[listId]);
}

export async function restoreListWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(host:CardsListLifecycleHost,listId:string,boardId:string):Promise<T|null>{
  return host.one<T>('UPDATE lists SET archived_at=NULL,position=COALESCE((SELECT max(position)+1 FROM lists WHERE board_id=$2 AND archived_at IS NULL),0) WHERE id=$1 AND archived_at IS NOT NULL RETURNING *',[listId,boardId]);
}

export async function deleteListWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(host:CardsListLifecycleHost,listId:string):Promise<T|null>{
  return host.one<T>('DELETE FROM lists WHERE id=$1 AND archived_at IS NOT NULL RETURNING id',[listId]);
}

/** Move a list and its labels across boards. Host keeps member checks, transaction boundaries, and audit events. */
export async function moveListWithCardsPlugin(tx:CardsListMoveTransaction,listId:string,targetBoardId:string):Promise<string|null>{
  const source=(await tx.query('SELECT title FROM lists WHERE id=$1 AND archived_at IS NULL',[listId])).rows[0];
  if(!source)return null;
  const position=Number((await tx.query('SELECT COALESCE(max(position)+1,0) AS next FROM lists WHERE board_id=$1 AND archived_at IS NULL',[targetBoardId])).rows[0]?.next||0);
  const cards=(await tx.query('SELECT id FROM cards WHERE list_id=$1',[listId])).rows;
  for(const card of cards){
    const labels=(await tx.query('SELECT l.name,l.color FROM card_labels cl JOIN labels l ON l.id=cl.label_id WHERE cl.card_id=$1',[card.id])).rows;
    await tx.query('DELETE FROM card_labels WHERE card_id=$1',[card.id]);
    for(const label of labels){
      let target=(await tx.query('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[targetBoardId,label.name,label.color])).rows[0];
      if(!target)target=(await tx.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[targetBoardId,label.name,label.color])).rows[0];
      if(!target)throw new Error('Moved list label resolution returned no row.');
      await tx.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[card.id,target.id]);
    }
  }
  await tx.query('UPDATE lists SET board_id=$2,position=$3 WHERE id=$1',[listId,targetBoardId,position]);
  await tx.query('UPDATE notifications SET board_id=$2 WHERE card_id IN (SELECT id FROM cards WHERE list_id=$1)',[listId,targetBoardId]);
  return String(source.title);
}
