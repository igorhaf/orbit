import type {DatabasePort} from '../database-port';
import type {QueueAccount,QueueEntry,QueueStore} from '../ports/queue-management';

export class PostgresQueueStore implements QueueStore {
  constructor(private db:Pick<DatabasePort,'one'|'query'>){}
  preferences(user:string){return this.db.one<{preferences:Record<string,unknown>|null}>('SELECT preferences FROM users WHERE id=$1',[user]);}
  async updatePreferences(user:string,changes:Record<string,unknown>){
    await this.db.query("UPDATE users SET preferences=COALESCE(preferences,'{}'::jsonb)||$2::jsonb WHERE id=$1",[user,JSON.stringify(changes)]);
  }
  entries(actor:string,root:boolean){return this.db.query<QueueEntry>(`WITH entries AS (
 SELECT r.id,r.user_id,'prompt'::text AS kind,r.status,r.card_id,r.project_id,r.created_at,r.started_at,r.finished_at,r.source::text AS detail FROM card_ai_runs r
 UNION ALL SELECT r.comment_id,r.user_id,'comment',r.status,r.card_id,r.project_id,r.created_at,r.started_at,r.finished_at,'Comentário' FROM card_ai_comment_jobs r
 UNION ALL SELECT r.id,r.user_id,'execution',r.status,r.card_id,r.project_id,r.created_at,r.started_at,r.finished_at,r.stage FROM card_runs r
 UNION ALL SELECT r.id,r.triggered_by,'delivery',r.status,r.card_id,r.project_id,r.created_at,r.started_at,r.finished_at,p.name FROM delivery_runs r JOIN delivery_pipelines p ON p.id=r.pipeline_id
 ),visible AS (
 SELECT e.*,c.title AS card_title,c.url_token,l.board_id,p.name AS project_name,u.name AS owner_name,
 row_number() OVER(PARTITION BY e.user_id,e.kind ORDER BY e.created_at DESC,e.id DESC) AS recent
 FROM entries e JOIN users u ON u.id=e.user_id LEFT JOIN cards c ON c.id=e.card_id LEFT JOIN lists l ON l.id=c.list_id LEFT JOIN ai_projects p ON p.id=e.project_id
 WHERE ($2 OR e.user_id=$1) AND ($2 OR e.card_id IS NULL OR EXISTS(SELECT 1 FROM authorized_board_members bm WHERE bm.board_id=l.board_id AND bm.user_id=$1))
 ) SELECT * FROM visible WHERE status IN ('queued','running','waiting_answer','waiting_approval') OR recent<=50 ORDER BY created_at,id`,[actor,root]);}
  accounts(owners:string[]){return this.db.query<QueueAccount>('SELECT id,name,preferences FROM users WHERE id=ANY($1::uuid[])',[owners]);}
}
