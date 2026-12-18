export type CardsBoardStateHost = {
  query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>;
};

/** Generic board availability state; the host enforces owner policy and domain/project invariants. */
export async function setBoardClosedWithCardsPlugin(host:CardsBoardStateHost,boardId:string,closed:boolean):Promise<void>{
  await host.query(closed
    ? "UPDATE boards SET closed_at=now() WHERE id=$1"
    : "UPDATE boards SET closed_at=NULL WHERE id=$1",[boardId]);
}
