export type CardsArchiveHost = {
  query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>;
};

/** Persist the generic archived state while the host keeps authorization, revision policy and audit events. */
export async function setCardArchivedWithCardsPlugin(host:CardsArchiveHost,id:string,archived:boolean,expectedRevision?:number,options:{touchUpdatedAt?:boolean}={}):Promise<boolean>{
  const touchUpdatedAt=archived||options.touchUpdatedAt===true;
  const sql=archived
    ? "UPDATE cards SET archived_at=now(),updated_at=now() WHERE id=$1 AND ($2::integer IS NULL OR card_revision=$2) RETURNING id"
    : `UPDATE cards SET archived_at=NULL${touchUpdatedAt?",updated_at=now()":""} WHERE id=$1 AND archived_at IS NOT NULL AND ($2::integer IS NULL OR card_revision=$2) RETURNING id`;
  return (await host.query(sql,[id,expectedRevision??null])).length>0;
}
