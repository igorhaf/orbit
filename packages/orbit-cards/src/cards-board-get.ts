export type CardsBoardGetHost={
  one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T|null>;
};

/** Fetch common board metadata; membership authorization and product-specific board enrichment remain host-owned. */
export async function getBoardWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(
  host:CardsBoardGetHost,boardId:string,userId:string,includeProjectEnvironment:boolean,
):Promise<T|null>{
  const projectFields=includeProjectEnvironment?'b.project_environment_id,pe.name AS project_environment_name,':'';
  const projectJoin=includeProjectEnvironment?'LEFT JOIN project_environments pe ON pe.id=b.project_environment_id':'';
  return host.one<T>(`SELECT b.id,b.title,b.background,b.description,b.closed_at,b.starred,b.owner_id,b.created_at,b.workspace_id,${projectFields}b.favorite_position,b.is_inbox,b.is_collection,b.ai_default_project_id,b.ai_default_model,b.ai_default_effort,u.ai_default_model AS ai_global_model,u.ai_default_effort AS ai_global_effort,
    (SELECT 'data:'||m.mime_type||';base64,'||replace(encode(m.data,'base64'), E'\\n', '') FROM board_media m WHERE m.board_id=b.id) AS background_image
    FROM boards b JOIN users u ON u.id=$2 ${projectJoin} WHERE b.id=$1`,[boardId,userId]);
}
