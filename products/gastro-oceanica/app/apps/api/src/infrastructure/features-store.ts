import type {PoolClient} from 'pg';
import type {Db} from '../db';
import type {FeatureAccount,FeatureCardReference,FeatureCardScope,FeatureNotification,FeatureReject,FeatureStore,FeatureWatchScope} from '../ports/features';

export class PostgresFeaturesStore implements FeatureStore {
  constructor(private readonly db:Db,private readonly bad:FeatureReject){}
  private async tx<T>(operation:(client:PoolClient)=>Promise<T>){
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(client);await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
  boardMember(board:string,user:string){
    return this.db.one<{role:string;closed_at:unknown}>('SELECT bm.role,b.closed_at FROM authorized_board_members bm JOIN boards b ON b.id=bm.board_id WHERE bm.board_id=$1 AND bm.user_id=$2',[board,user]);
  }
  boardState(board:string){return this.db.one<{closed_at:unknown}>('SELECT closed_at FROM boards WHERE id=$1',[board]);}
  cardScope(card:string){return this.db.one<FeatureCardScope>('SELECT l.board_id,l.archived_at AS list_archived,c.archived_at AS card_archived,c.kind FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1',[card]);}
  async isVaultCard(card:string){return Boolean(await this.db.one('SELECT id FROM vault_items WHERE card_id=$1',[card]));}
  account(user:string){return this.db.one<FeatureAccount>('SELECT id,name,email,avatar_url,preferences,ai_default_model,ai_default_effort,created_at,is_root FROM users WHERE id=$1',[user]);}
  loginHistory(user:string){return this.db.query<{id:string;logged_at:Date;device_label:string}>("SELECT id,logged_at,device_label FROM auth_login_history WHERE user_id=$1 AND logged_at>=now()-interval '180 days' ORDER BY logged_at DESC,id DESC LIMIT 100",[user]);}
  securityActivity(user:string,actions:string[]){
    return this.db.query<{id:string;action:string;created_at:Date}>("SELECT id::text,action,created_at FROM access_audit WHERE ((actor_id=$1 AND action NOT IN ('account.password.admin_changed','account.access.admin_changed')) OR (target=$1::text AND action IN ('account.password.admin_changed','account.access.admin_changed'))) AND created_at>=now()-interval '180 days' AND action=ANY($2::text[]) ORDER BY created_at DESC,id DESC LIMIT 100",[user,actions]);
  }
  async updateProfile(user:string,name:string|null,avatar:string|null|undefined){
    await this.tx(async client=>{
      await client.query('UPDATE users SET name=COALESCE($2,name),avatar_url=CASE WHEN $3::boolean THEN $4::text ELSE avatar_url END WHERE id=$1',[user,name,avatar!==undefined,avatar??null]);
      if(name!==null||avatar!==undefined)await client.query("INSERT INTO access_audit(actor_id,action) VALUES($1,'account.profile.updated')",[user]);
    });
  }
  vaultCategories(user:string){return this.db.query<{id:string}>('SELECT id FROM vault_categories WHERE owner_id=$1',[user]);}
  async updatePreferences(user:string,changes:Record<string,unknown>){
    await this.tx(async client=>{
      await client.query('UPDATE users SET preferences=preferences || $2::jsonb WHERE id=$1',[user,JSON.stringify(changes)]);
      if(changes.notifications===false||changes.emailNotifications===false)await client.query("UPDATE notification_email_deliveries SET status='cancelled',updated_at=now() WHERE user_id=$1 AND status='pending'",[user]);
      if(changes.notifications===false)await client.query("UPDATE notification_push_deliveries SET status='cancelled',updated_at=now() WHERE user_id=$1 AND status='pending'",[user]);
    });
  }
  async visit(board:string,user:string){
    await this.db.query(`INSERT INTO board_visits(board_id,user_id,visited_at) VALUES($1,$2,now()) ON CONFLICT(board_id,user_id) DO UPDATE SET visited_at=excluded.visited_at`,[board,user]);
  }
  async reorderFavorites(user:string,ids:string[]){
    await this.tx(async client=>{
      const rows=(await client.query<{id:string}>(`SELECT b.id FROM boards b JOIN authorized_board_members bm ON bm.board_id=b.id
        WHERE bm.user_id=$1 AND b.starred AND b.closed_at IS NULL ORDER BY b.id FOR UPDATE OF b`,[user])).rows;
      if(rows.length!==ids.length)this.bad('Inclua todos os quadros favoritos.');
      const available=new Set(rows.map(row=>row.id));
      if(ids.some(id=>!available.has(id)))this.bad('Quadro favorito não encontrado.',404);
      if(ids.length){
        const result=await client.query(`UPDATE boards b SET favorite_position=p.ordinality-1 FROM unnest($1::uuid[]) WITH ORDINALITY p(id,ordinality)
          WHERE b.id=p.id AND b.starred AND b.closed_at IS NULL AND EXISTS(SELECT 1 FROM authorized_board_members bm WHERE bm.board_id=b.id AND bm.user_id=$2) RETURNING b.id`,[ids,user]);
        if(result.rowCount!==ids.length)this.bad('Quadro favorito não encontrado.',404);
      }
    });
  }
  async directBoardMember(board:string,user:string){return Boolean(await this.db.one('SELECT 1 FROM authorized_board_members WHERE board_id=$1 AND user_id=$2',[board,user]));}
  toggleCardMember(card:string,user:string){
    return this.tx(async client=>{
      const locked=await client.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[card]);if(!locked.rows.length)this.bad('Cartão não encontrado.',404);
      const existing=(await client.query('SELECT 1 FROM card_assignees WHERE card_id=$1 AND user_id=$2',[card,user])).rows.length>0;
      if(existing)await client.query('DELETE FROM card_assignees WHERE card_id=$1 AND user_id=$2',[card,user]);
      else{
        await client.query('INSERT INTO card_assignees(card_id,user_id) VALUES($1,$2)',[card,user]);
        await client.query('INSERT INTO card_watchers(card_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[card,user]);
      }
      return !existing;
    });
  }
  async cardTitle(card:string){return (await this.db.one<{title:string}>('SELECT title FROM cards WHERE id=$1',[card]))?.title??null;}
  assignees(card:string,except?:string){return except===undefined?this.db.query<{user_id:string}>('SELECT user_id FROM card_assignees WHERE card_id=$1',[card]):this.db.query<{user_id:string}>('SELECT user_id FROM card_assignees WHERE card_id=$1 AND user_id<>$2',[card,except]);}
  boardMembers(board:string){return this.db.query<{user_id:string}>('SELECT user_id FROM authorized_board_members WHERE board_id=$1',[board]);}
  async addActivity(actor:string,board:string|null,card:string|null,kind:string,body:string){await this.db.query('INSERT INTO activities(actor_id,board_id,card_id,kind,body) VALUES($1,$2,$3,$4,$5)',[actor,board,card,kind,body]);}
  async addNotification(user:string,board:string,card:string|null,kind:string,title:string,body:string){
    await this.db.query(`INSERT INTO notifications(plugin_id,user_id,board_id,card_id,kind,title,body) VALUES('cards',$1,$2,$3,$4,$5,$6)`,[user,board,card,kind,title,body]);
  }
  watchers(board:string,card:string|null){
    if(!card)return this.db.query<{user_id:string}>('SELECT user_id FROM board_watchers WHERE board_id=$1',[board]);
    return this.db.query<{user_id:string}>(`SELECT user_id FROM board_watchers WHERE board_id=$1
      UNION SELECT user_id FROM card_watchers WHERE card_id=$2
      UNION SELECT lw.user_id FROM list_watchers lw JOIN cards c ON c.list_id=lw.list_id WHERE c.id=$2`,[board,card]);
  }
  async watches(card:string,board:string,user:string){
    const row=await this.db.one<{card:boolean;list:boolean;board:boolean}>(`SELECT
      EXISTS(SELECT 1 FROM card_watchers WHERE card_id=$1 AND user_id=$2) AS card,
      EXISTS(SELECT 1 FROM list_watchers lw JOIN cards c ON c.list_id=lw.list_id WHERE c.id=$1 AND lw.user_id=$2) AS list,
      EXISTS(SELECT 1 FROM board_watchers WHERE board_id=$3 AND user_id=$2) AS board`,[card,user,board]);
    return row??{card:false,list:false,board:false};
  }
  listBoard(list:string){return this.db.one<{board_id:string}>('SELECT board_id FROM lists WHERE id=$1',[list]);}
  toggleWatch(scope:FeatureWatchScope,id:string,user:string){
    const relation={card:{table:'card_watchers',key:'card_id',parent:'cards'},list:{table:'list_watchers',key:'list_id',parent:'lists'},board:{table:'board_watchers',key:'board_id',parent:'boards'}}[scope];
    return this.tx(async client=>{
      const locked=await client.query(`SELECT id FROM ${relation.parent} WHERE id=$1 FOR UPDATE`,[id]);if(!locked.rows.length)this.bad('Recurso não encontrado.',404);
      const existing=(await client.query(`SELECT 1 FROM ${relation.table} WHERE ${relation.key}=$1 AND user_id=$2`,[id,user])).rows.length>0;
      if(existing)await client.query(`DELETE FROM ${relation.table} WHERE ${relation.key}=$1 AND user_id=$2`,[id,user]);
      else await client.query(`INSERT INTO ${relation.table}(${relation.key},user_id) VALUES($1,$2)`,[id,user]);
      return !existing;
    });
  }
  async home(userId: string) {
    const [upNext, highlights, yourItems, recentBoards, favorites, recentConversations] = await Promise.all([
      this.db.query(`SELECT c.id,c.url_token,c.title,c.description,c.due_date,false AS completed,c.list_id,l.title AS list_title,
        (c.due_date IS NOT NULL AND c.due_date<now()) AS overdue,
        b.id AS board_id,b.title AS board_title,b.background,ca.user_id IS NOT NULL AS assigned_to_me
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        LEFT JOIN card_assignees ca ON ca.card_id=c.id AND ca.user_id=$1
        WHERE b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL AND ((c.due_date IS NOT NULL AND c.due_date<=now()+interval '7 days') OR ca.user_id IS NOT NULL)
        ORDER BY c.due_date ASC NULLS LAST,c.updated_at DESC LIMIT 40`,[userId]),
      this.activities(userId,18),
      this.db.query(`SELECT ci.id,ci.text,ci.completed,ci.due_date,c.id AS card_id,c.url_token AS card_url_token,c.title AS card_title,
        (ci.due_date IS NOT NULL AND ci.due_date<now()) AS overdue,
        b.id AS board_id,b.title AS board_title FROM checklist_items ci
        JOIN cards c ON c.id=ci.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE ci.assignee_id=$1 AND b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL ORDER BY ci.completed,ci.due_date ASC NULLS LAST,ci.position LIMIT 80`,[userId]),
      this.db.query(`SELECT b.id,b.title,b.background,b.starred,b.workspace_id,w.name AS workspace_name,v.visited_at,
        (SELECT 'data:'||m.mime_type||';base64,'||replace(encode(m.data,'base64'), E'\n', '') FROM board_media m WHERE m.board_id=b.id) AS background_image
        FROM board_visits v JOIN boards b ON b.id=v.board_id
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        LEFT JOIN workspaces w ON w.id=b.workspace_id WHERE v.user_id=$1 AND b.closed_at IS NULL ORDER BY v.visited_at DESC LIMIT 8`,[userId]),
      this.db.query(`SELECT b.id,b.title,b.background,b.starred,b.workspace_id,w.name AS workspace_name,b.favorite_position,
        (SELECT 'data:'||m.mime_type||';base64,'||replace(encode(m.data,'base64'), E'\n', '') FROM board_media m WHERE m.board_id=b.id) AS background_image
        FROM boards b JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        LEFT JOIN workspaces w ON w.id=b.workspace_id WHERE b.starred AND b.closed_at IS NULL ORDER BY b.favorite_position ASC NULLS LAST,b.created_at DESC`,[userId]),
      this.db.query(`SELECT cm.id,cm.body,cm.created_at,c.id AS card_id,c.url_token AS card_url_token,c.title AS card_title,
        b.id AS board_id,b.title AS board_title,COALESCE(cm.author_label,u.name) AS author_name
        FROM comments cm JOIN users u ON u.id=cm.author_id JOIN cards c ON c.id=cm.card_id
        JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL ORDER BY cm.created_at DESC LIMIT 6`,[userId]),
    ]);
    return { upNext,highlights,yourItems,recentBoards,favorites,recentConversations };
  }

  async trashSummary(userId: string) {
    const [closedBoards,archivedLists,archivedCards]=await Promise.all([
      this.db.one<{count:number}>(`SELECT count(*)::int AS count FROM boards b
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1 WHERE b.closed_at IS NOT NULL AND NOT b.is_inbox`,[userId]),
      this.db.one<{count:number}>(`SELECT count(*)::int AS count FROM lists l
        JOIN boards b ON b.id=l.board_id JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE l.archived_at IS NOT NULL AND b.closed_at IS NULL AND NOT b.is_inbox`,[userId]),
      this.db.one<{count:number}>(`SELECT count(*)::int AS count FROM cards c
        JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE c.archived_at IS NOT NULL AND l.archived_at IS NULL AND b.closed_at IS NULL AND NOT b.is_inbox`,[userId]),
    ]);
    return {closedBoards:closedBoards?.count||0,archivedLists:archivedLists?.count||0,archivedCards:archivedCards?.count||0};
  }

  async activities(userId: string, limit=30) {
    return this.db.query(`SELECT a.id,a.kind,a.body,a.created_at,a.card_id,a.board_id,
      b.title AS board_title,c.title AS card_title,c.url_token AS card_url_token,u.name AS actor_name
      FROM activities a JOIN users u ON u.id=a.actor_id
      LEFT JOIN boards b ON b.id=a.board_id LEFT JOIN cards c ON c.id=a.card_id
      WHERE (a.board_id IS NULL OR (b.closed_at IS NULL AND NOT b.is_collection)) AND (a.actor_id=$1 OR (a.board_id IS NOT NULL AND EXISTS
        (SELECT 1 FROM authorized_board_members bm WHERE bm.board_id=a.board_id AND bm.user_id=$1)))
      ORDER BY a.created_at DESC LIMIT $2`,[userId,Math.min(limit,100)]);
  }


  async assignedCards(userId:string){
    return await this.db.query<{id:string;board_id:string;title:string}>(`SELECT c.id,c.url_token,c.title,c.description,c.due_date,false AS completed,true AS assigned_to_me,b.id AS board_id,
      b.title AS board_title,b.background,l.title AS list_title
      FROM card_assignees ca JOIN cards c ON c.id=ca.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      WHERE ca.user_id=$1 AND b.closed_at IS NULL AND NOT b.is_collection AND l.archived_at IS NULL AND c.archived_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
      ORDER BY c.due_date ASC NULLS LAST,c.updated_at DESC`,[userId]);
  }
  async assignToInbox(user:string,cards:FeatureCardReference[]){
    await this.tx(async client=>{
      const ids=cards.map(card=>card.id).sort();
      const rows=(await client.query<{id:string;board_id:string;archived_at:unknown;list_archived:unknown;closed_at:unknown;kind:string;vault:boolean}>(`SELECT c.id,l.board_id,c.archived_at,l.archived_at AS list_archived,b.closed_at,c.kind,
        EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) AS vault FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        WHERE c.id=ANY($1::uuid[]) ORDER BY c.id FOR UPDATE OF c`,[ids])).rows;
      const expected=new Map(cards.map(card=>[card.id,card.boardId]));
      if(rows.length!==cards.length||rows.some(row=>row.board_id!==expected.get(row.id)||row.archived_at||row.list_archived||row.closed_at||!['normal','template'].includes(row.kind)||row.vault))this.bad('O cartão mudou; atualize o quadro e tente novamente.',409);
      const inserted=(await client.query<{card_id:string}>(`INSERT INTO card_assignees(card_id,user_id) SELECT id,$2 FROM unnest($1::uuid[]) AS target(id) ORDER BY id
        ON CONFLICT DO NOTHING RETURNING card_id`,[ids,user])).rows.map(row=>row.card_id);
      await client.query(`INSERT INTO card_watchers(card_id,user_id) SELECT id,$2 FROM unnest($1::uuid[]) AS target(id) ORDER BY id ON CONFLICT DO NOTHING`,[ids,user]);
      if(inserted.length)await client.query(`INSERT INTO activities(actor_id,board_id,card_id,kind,body)
        SELECT $1,board_id,id,'assigned','assumiu o cartão pelo Inbox' FROM unnest($2::uuid[],$3::uuid[]) AS target(id,board_id) ORDER BY id`,[user,inserted,inserted.map(id=>expected.get(id))]);
    });
  }
  async planner(userId:string, boardId?:string) {
    const boardFilter=boardId?` AND b.id=$2`:''; const params=boardId?[userId,boardId]:[userId];
    const cards=await this.db.query(`SELECT c.id,c.url_token,c.title,c.due_date,c.schedule_start_at,c.schedule_end_at,false AS completed,b.id AS board_id,b.title AS board_title,l.title AS list_title
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN authorized_board_members bm ON bm.board_id=b.id
      LEFT JOIN card_assignees ca ON ca.card_id=c.id AND ca.user_id=$1 WHERE bm.user_id=$1 AND (ca.user_id=$1 OR b.is_inbox) AND (c.due_date IS NOT NULL OR c.schedule_start_at IS NOT NULL) AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL${boardFilter} ORDER BY COALESCE(c.schedule_start_at,c.due_date)`,params);
    return {cards};
  }

  scheduleTarget(user:string,board:string|null){
    return board?this.db.one<{id:string}>(`SELECT l.id FROM lists l JOIN authorized_board_members bm ON bm.board_id=l.board_id WHERE l.board_id=$1 AND bm.user_id=$2 AND l.archived_at IS NULL ORDER BY l.position LIMIT 1`,[board,user]):this.db.one<{id:string}>('SELECT l.id FROM lists l JOIN boards b ON b.id=l.board_id WHERE b.owner_id=$1 AND b.is_inbox AND l.archived_at IS NULL ORDER BY l.position LIMIT 1',[user]);
  }
  createScheduledCard(list:string,title:string,description:string,start:Date,end:Date,allDay:boolean){
    return this.db.one(`INSERT INTO cards(list_id,title,description,due_date,position,schedule_start_at,schedule_end_at,schedule_all_day) VALUES($1,$2,$3,$4,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1 AND archived_at IS NULL),0),$5,$6,$7) RETURNING id,title,due_date,schedule_start_at,schedule_end_at`,[list,title,description,start,start,end,allDay]);
  }
  async clearExpiredDueNotifications(userId:string){
    await this.db.query(`DELETE FROM notifications n WHERE n.user_id=$1 AND n.kind='due'
      AND NOT EXISTS (SELECT 1 FROM cards c WHERE c.id=n.card_id AND c.archived_at IS NULL
        AND c.due_date=n.due_at AND c.reminder_minutes IS NOT NULL
        AND EXISTS (SELECT 1 FROM lists l JOIN boards b ON b.id=l.board_id WHERE l.id=c.list_id AND l.archived_at IS NULL AND b.closed_at IS NULL))`,[userId]);
  }
  async createDueNotifications(userId:string){
      await this.db.query(`INSERT INTO notifications(plugin_id,user_id,board_id,card_id,kind,title,body,due_at)
        SELECT 'planner',$1,b.id,c.id,'due',CASE WHEN c.due_date<now() THEN 'Cartão vencido' ELSE 'Prazo próximo' END,
          c.title,c.due_date FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.due_date IS NOT NULL
          AND c.reminder_minutes IS NOT NULL AND c.due_date<=now()+c.reminder_minutes*interval '1 minute'
        ON CONFLICT DO NOTHING`,[userId]);
  }
  notifications(userId:string){
    return this.db.query<FeatureNotification>(`SELECT n.id,n.plugin_id,n.target_url,n.kind,n.title,n.body,n.created_at,n.read_at,n.board_id,n.card_id,
      b.title AS board_title,c.url_token AS card_url_token FROM notifications n LEFT JOIN boards b ON b.id=n.board_id LEFT JOIN cards c ON c.id=n.card_id
      WHERE n.user_id=$1 ORDER BY n.created_at DESC LIMIT 80`,[userId]);
  }
  async markNotification(user:string,id:string){return Boolean(await this.db.one('UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2 RETURNING id',[id,user]));}
  async markCardPromptNotificationsRead(userId:string,boardId:string,cardId:string){
    await this.db.query(`UPDATE notifications SET read_at=COALESCE(read_at,now())
      WHERE user_id=$1 AND board_id=$2 AND card_id=$3 AND kind IN ('prompt_execution','card_execution')
        AND title<>'Prompt na fila' AND read_at IS NULL`,[userId,boardId,cardId]);
  }
  async markAllNotifications(user:string){await this.db.query('UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE user_id=$1 AND read_at IS NULL',[user]);}
  async clearAllNotifications(user:string){await this.db.query('DELETE FROM notifications WHERE user_id=$1',[user]);}
}
