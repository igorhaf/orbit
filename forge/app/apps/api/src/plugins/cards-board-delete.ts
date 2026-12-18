export type CardsBoardDeleteHost = {
  query(sql:string,args?:unknown[]):Promise<unknown>;
};

/** Delete one board row after the product host has enforced ownership and board-count policy. */
export async function deleteBoardWithCardsPlugin(host:CardsBoardDeleteHost,boardId:string):Promise<void>{
  await host.query('DELETE FROM boards WHERE id=$1',[boardId]);
}
