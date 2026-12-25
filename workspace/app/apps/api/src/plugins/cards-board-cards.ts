export type CardsBoardCardsHost={
  query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T[]>;
};

/** Load the shared board card projection; feature enrichment remains in Orbit UI/layout adapters. */
export function getBoardCardsWithCardsPlugin<T extends Record<string,unknown>=Record<string,unknown>>(host:CardsBoardCardsHost,boardId:string,userId:string,includeIdentity=false):Promise<T[]>{
  return host.query<T>(`SELECT slot.id,
      ${includeIdentity?`ci.code AS card_code,pi.code AS project_code,
      (SELECT gc.sha FROM git_card_commits gc JOIN git_repositories gr ON gr.id=gc.repository_id
       WHERE gc.card_id=c.id AND gr.owner_id=$2 AND gr.project_id=p.id
       ORDER BY gc.created_at DESC,gc.id DESC LIMIT 1) AS latest_commit,
      (SELECT wi.code FROM card_runs cr JOIN workspace_identities wi ON wi.kind='RUN' AND wi.entity_key=cr.id::text WHERE cr.card_id=c.id ORDER BY cr.created_at DESC,cr.id DESC LIMIT 1) AS execution_code,`:''}slot.list_id,slot.position,slot.kind,slot.target_board_id,slot.link_url,
      slot.mirror_source_id AS source_card_id,slot.mirror_expanded,c.kind AS source_kind,
      source_board.id AS source_board_id,source_board.title AS source_board_title,
      (SELECT title FROM boards WHERE id=slot.target_board_id) AS target_board_title,
      c.card_revision,c.title,c.description,slot.url_token,c.start_date,c.due_date,c.reminder_minutes,c.recurrence,false AS completed,c.ai_project_id,c.ai_model,c.ai_effort,c.ai_execution_mode,p.ai_default_model AS ai_project_default_model,p.ai_default_effort AS ai_project_default_effort,u.ai_default_model AS ai_global_model,u.ai_default_effort AS ai_global_effort,c.created_at,c.updated_at,
      c.schedule_start_at,c.schedule_end_at,c.schedule_all_day,c.schedule_time_zone,
      CASE WHEN c.schedule_start_at IS NULL THEN NULL ELSE json_build_object('startAt',c.schedule_start_at,'endAt',c.schedule_end_at,'allDay',c.schedule_all_day,'timeZone',c.schedule_time_zone) END AS schedule,
      (SELECT json_build_object('enabled',e.enabled,'project_id',e.project_id,'agent',e.agent,'executor',e.executor) FROM card_execution_configs e WHERE e.card_id=c.id AND e.enabled) AS execution,
      (SELECT json_build_object('status',CASE WHEN EXISTS(SELECT 1 FROM notifications failed WHERE failed.user_id=$2 AND failed.card_id=c.id
          AND failed.kind='card_execution' AND failed.title='Falha na execução' AND failed.read_at IS NULL) THEN 'failed' ELSE r.status END,
        'unread',EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=$2 AND n.card_id=c.id AND n.kind='card_execution' AND n.read_at IS NULL))
        FROM card_runs r WHERE r.card_id=c.id ORDER BY r.created_at DESC LIMIT 1) AS result,
      (SELECT json_build_object('status',COALESCE(
        (SELECT active.status FROM card_ai_runs active WHERE active.card_id=c.id AND active.status IN ('queued','running','waiting_answer') ORDER BY CASE active.status WHEN 'waiting_answer' THEN 0 WHEN 'running' THEN 1 ELSE 2 END,active.created_at DESC,active.id DESC LIMIT 1),
        (SELECT CASE WHEN bool_or(jobs.status='running') THEN 'running' WHEN count(*) > 0 THEN 'queued' END FROM card_ai_comment_jobs jobs WHERE jobs.card_id=c.id AND jobs.status IN ('queued','running')),
        (SELECT 'error' WHERE EXISTS(SELECT 1 FROM notifications failed WHERE failed.user_id=$2 AND failed.card_id=c.id
          AND failed.kind='prompt_execution' AND failed.title='Falha no prompt' AND failed.read_at IS NULL)),
        (SELECT latest.status FROM card_ai_runs latest WHERE latest.card_id=c.id ORDER BY latest.started_at DESC,latest.id DESC LIMIT 1)),
        'finished_at',NULLIF(GREATEST(
          COALESCE((SELECT latest.finished_at FROM card_ai_runs latest WHERE latest.card_id=c.id ORDER BY latest.started_at DESC,latest.id DESC LIMIT 1),'-infinity'::timestamptz),
          COALESCE((SELECT max(n.created_at) FROM notifications n WHERE n.user_id=$2 AND n.card_id=c.id AND n.kind IN ('prompt_execution','card_execution')),'-infinity'::timestamptz)),
          '-infinity'::timestamptz),
        'unread',EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=$2 AND n.card_id=c.id
          AND n.kind='prompt_execution' AND n.title<>'Prompt na fila' AND n.read_at IS NULL))) AS prompt,
      (c.due_date IS NOT NULL AND c.due_date<now()) AS overdue,
      COALESCE((SELECT json_agg(json_build_object('id',label.id,'name',label.name,'color',label.color) ORDER BY label.name,label.id) FROM card_labels cl JOIN labels label ON label.id=cl.label_id WHERE cl.card_id=c.id),'[]'::json) AS labels,
      (SELECT count(*)::int FROM comments cm WHERE cm.card_id=c.id) AS comment_count,
      (SELECT count(*)::int FROM card_contexts ref JOIN cards reference ON reference.id=ref.context_card_id
        JOIN lists reference_list ON reference_list.id=reference.list_id
        WHERE ref.card_id=c.id AND reference_list.board_id=source_list.board_id
          AND reference.archived_at IS NULL AND reference_list.archived_at IS NULL) AS context_count,
      (SELECT count(*)::int FROM checklist_items ci WHERE ci.card_id=c.id) AS checklist_total,
      (SELECT count(*)::int FROM checklist_items ci WHERE ci.card_id=c.id AND ci.completed) AS checklist_done,
      EXISTS(SELECT 1 FROM card_assignees ca WHERE ca.card_id=c.id AND ca.user_id=$2) AS assigned_to_me,
      COALESCE((SELECT json_agg(json_build_object('id',u.id,'name',u.name,'email',u.email,'avatar_url',u.avatar_url)) FROM card_assignees ca JOIN users u ON u.id=ca.user_id WHERE ca.card_id=c.id),'[]'::json) AS assignees,
      COALESCE((SELECT json_agg(json_build_object('field_id',v.field_id,'value',v.value,'type',f.type) ORDER BY f.position,f.id)
        FROM card_custom_values v JOIN custom_fields f ON f.id=v.field_id
        WHERE v.card_id=c.id AND f.board_id=source_board.id AND f.show_on_card),'[]'::json) AS custom_values
      FROM cards slot JOIN lists li ON li.id=slot.list_id
      JOIN cards c ON c.id=COALESCE(slot.mirror_source_id,slot.id)
      JOIN lists source_list ON source_list.id=c.list_id JOIN boards source_board ON source_board.id=source_list.board_id
      ${includeIdentity?`LEFT JOIN workspace_identities ci ON ci.kind='CARD' AND ci.entity_key=c.id::text
      LEFT JOIN workspace_identities pi ON pi.kind='PRJ' AND pi.entity_key=source_board.project_environment_id`:''}
      LEFT JOIN ai_projects p ON p.id=COALESCE(c.ai_project_id,(SELECT ai_default_project_id FROM boards WHERE id=source_board.id)) JOIN users u ON u.id=$2
      WHERE li.board_id=$1 AND li.archived_at IS NULL AND slot.archived_at IS NULL AND c.archived_at IS NULL
        AND NOT EXISTS(SELECT 1 FROM vault_items vaulted WHERE vaulted.card_id=c.id)
      ORDER BY slot.position,slot.created_at`,[boardId,userId]);
}
