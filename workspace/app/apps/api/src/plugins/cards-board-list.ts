export type CardsBoardListHost = {
  query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>;
};
export type CardsBoardListRow=Record<string,unknown>&{id:string;is_collection:boolean};

const commonSelect=`SELECT b.id,b.title,b.background,b.starred,b.owner_id,b.created_at,b.workspace_id,{{project_fields}}b.favorite_position,b.description,b.closed_at,b.is_inbox,b.is_collection,
  (SELECT 'data:'||m.mime_type||';base64,'||replace(encode(m.data,'base64'), E'\\n', '') FROM board_media m WHERE m.board_id=b.id) AS background_image,
  w.name AS workspace_name,v.visited_at,
  (SELECT count(*)::int FROM authorized_board_members bm2 WHERE bm2.board_id=b.id) AS member_count,
  COALESCE(card_stats.card_count,0)::int AS card_count,
  0::int AS completed_card_count
  FROM boards b LEFT JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
  LEFT JOIN workspaces w ON w.id=b.workspace_id
  {{project_join}}
  LEFT JOIN board_visits v ON v.board_id=b.id AND v.user_id=$1
  LEFT JOIN LATERAL (
    SELECT count(*) AS card_count
    FROM lists l JOIN cards c ON c.list_id=l.id
    WHERE l.board_id=b.id AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.kind<>'separator'
  ) card_stats ON true
  WHERE bm.user_id=$1 AND (b.closed_at IS NOT NULL)=($2='closed') ORDER BY b.starred DESC,b.favorite_position ASC NULLS LAST,v.visited_at DESC NULLS LAST,b.created_at DESC`;

/** List boards with the common membership, visits and card-count projection; hosts add access-provider boards separately. */
export async function listBoardsWithCardsPlugin<T extends CardsBoardListRow=CardsBoardListRow>(
  host:CardsBoardListHost,userId:string,status:string,includeProjectEnvironment:boolean,
):Promise<T[]>{
  const projectFields=includeProjectEnvironment?'b.project_environment_id,pe.name AS project_environment_name,':'';
  const projectJoin=includeProjectEnvironment?'LEFT JOIN project_environments pe ON pe.id=b.project_environment_id':'';
  const sql=commonSelect.replace('{{project_fields}}',projectFields).replace('{{project_join}}',projectJoin);
  return host.query<T>(sql,[userId,status]);
}
