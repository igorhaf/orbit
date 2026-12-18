export type CardsCopyContentTransaction={
  query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<{rows:T[]}>;
};

/** Copy shared card layout and checklist content; hosts keep the small adapter used by their other operations. */
export async function copyCardContentWithCardsPlugin(
  tx:CardsCopyContentTransaction,sourceCardId:string,targetCardId:string,includeChecklists=true,
):Promise<void>{
  await tx.query(`INSERT INTO card_plugin_layouts(card_id,plugin_ids,data,card_type_id) SELECT $1,plugin_ids,data,card_type_id FROM card_plugin_layouts WHERE card_id=$2
    ON CONFLICT(card_id) DO UPDATE SET plugin_ids=ARRAY(SELECT DISTINCT unnest(card_plugin_layouts.plugin_ids||EXCLUDED.plugin_ids)),data=card_plugin_layouts.data||EXCLUDED.data,card_type_id=COALESCE(card_plugin_layouts.card_type_id,EXCLUDED.card_type_id)`,[targetCardId,sourceCardId]);
  if(!includeChecklists)return;
  const groups=(await tx.query('SELECT id,title,position FROM checklists WHERE card_id=$1 ORDER BY position',[sourceCardId])).rows;
  if(groups.length){
    const checklist=(await tx.query("INSERT INTO checklists(card_id,title,position) VALUES($1,'Checklist',0) RETURNING id",[targetCardId])).rows[0];
    if(!checklist)throw new Error('Checklist copy insert returned no row.');
    await tx.query(`INSERT INTO checklist_items(card_id,checklist_id,text,completed,position,due_date)
      SELECT $1,$2,ci.text,ci.completed,row_number() OVER (ORDER BY cl.position,ci.position,ci.id)-1,ci.due_date
      FROM checklist_items ci JOIN checklists cl ON cl.id=ci.checklist_id
      WHERE cl.card_id=$3 ORDER BY cl.position,ci.position,ci.id`,[targetCardId,checklist.id,sourceCardId]);
  }
}
