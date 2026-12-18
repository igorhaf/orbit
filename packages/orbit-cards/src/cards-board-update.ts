export type CardsBoardUpdateHost = {
  query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>;
};

/** Persist generic board presentation and favorite fields; the host validates policy and derives favorite ordering. */
export async function updateBoardWithCardsPlugin<T extends Record<string,unknown> = Record<string,unknown>>(
  host:CardsBoardUpdateHost,
  input:{boardId:string;title:string|null;background:string|null;starred:boolean|null;workspaceId:string|null;favoritePosition:number|null|undefined;description:string|undefined},
):Promise<T|undefined>{
  return (await host.query<T>(`UPDATE boards SET title=COALESCE($2,title),background=COALESCE($3,background),
    starred=COALESCE($4,starred),workspace_id=COALESCE($5,workspace_id),
    favorite_position=CASE WHEN $6::boolean THEN $7::double precision ELSE favorite_position END,
    description=CASE WHEN $8::boolean THEN $9::text ELSE description END
    WHERE id=$1 RETURNING *`,[
      input.boardId,input.title,input.background,input.starred,input.workspaceId,
      input.favoritePosition!==undefined,input.favoritePosition??null,input.description!==undefined,input.description??null,
    ])).at(0);
}
