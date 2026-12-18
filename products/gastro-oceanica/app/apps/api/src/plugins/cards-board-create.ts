type BoardRow = {id:string;[key:string]:unknown};
export type CardsBoardCreateTransaction = {
  query(sql:string,args?:unknown[]):Promise<{rows:BoardRow[]}>;
};

/** Persist generic board rows, ownership and the shared default architecture relation inside a host transaction. */
export async function createBoardWithCardsPlugin<T extends BoardRow=BoardRow>(
  transaction:CardsBoardCreateTransaction,
  input:{title:string;background:string;ownerId:string;workspaceId:string;projectEnvironmentId?:string},
):Promise<T>{
  const projectEnvironmentId=input.projectEnvironmentId;
  const insert=projectEnvironmentId===undefined
    ? await transaction.query('INSERT INTO boards(title,background,owner_id,workspace_id) VALUES($1,$2,$3,$4) RETURNING *',[input.title,input.background,input.ownerId,input.workspaceId])
    : await transaction.query('INSERT INTO boards(title,background,owner_id,workspace_id,project_environment_id) VALUES($1,$2,$3,$4,$5) RETURNING *',[input.title,input.background,input.ownerId,input.workspaceId,projectEnvironmentId]);
  const board=insert.rows[0];
  if(!board)throw new Error('Board insert returned no row.');
  const boardId=String(board.id);
  await transaction.query('INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,$3)',[boardId,input.ownerId,'owner']);
  await transaction.query(`INSERT INTO board_architecture_contracts(board_id,reference_board_id)
    SELECT $1,b.id FROM boards b JOIN ai_projects p ON p.id=b.ai_default_project_id
    WHERE b.owner_id=$2 AND p.is_internal_orbit AND b.closed_at IS NULL AND b.id<>$1
    ORDER BY b.created_at LIMIT 1`,[boardId,input.ownerId]);
  return board as T;
}
