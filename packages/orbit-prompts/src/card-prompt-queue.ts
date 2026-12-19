import type {DatabasePort} from '../../database-port';

type Effort = 'low'|'medium'|'high'|'xhigh';
export type CommentJob = {comment_id:string;card_id:string;user_id:string;project_id:string;model:string;effort:Effort};
export type CommentReply = CommentJob & {authorLabel:string};
export const commentPromptKeyPrefix='orbit-comment:';
export const commentPromptRequestKey=(commentId:string)=>`${commentPromptKeyPrefix}${commentId}`;

interface QueueHost {
  available():boolean;
  providerAvailable():boolean;
  quota():Promise<unknown>;
  recoverStaleRuns():Promise<void>;
  execute(job:CommentReply,instruction:string):Promise<unknown>;
  commentChanged(cardId:string,userId:string):Promise<void>;
  errorMessage(error:unknown):string;
  reportError(error:unknown):void;
}

function replyAuthorLabel(model:string,effort:Effort){
  const version=/^gpt-([0-9]+(?:\.[0-9]+)?)-/.exec(model)?.[1]||'GPT';
  const name=model.split(/[-_:/.]/).filter(Boolean).at(-1)?.replace(/^[a-z]/,letter=>letter.toUpperCase())||model;
  const efforts:Record<Effort,string>={low:'Baixo',medium:'Médio',high:'Alto',xhigh:'Muito alto'};
  return `[GPT] [${name}] [v${version}] [${efforts[effort]}]`;
}

/** Dispatches durable comment jobs. The prompt run owns execution after dispatch. */
export class CardPromptQueue {
  private readonly dispatches=new Map<string,Promise<void>>();
  private maintenance:Promise<void>|undefined;
  private timer:ReturnType<typeof setInterval>|undefined;
  private stopped=false;
  private readonly capacity:number;

  constructor(private readonly db:Pick<DatabasePort,'pool'|'query'|'one'>,private readonly host:QueueHost){
    // A dispatch holds one advisory lock while the host may need more connections.
    this.capacity=Math.max(1,Math.floor((db.pool?.options?.max??10)/3));
  }

  async start(){
    if(this.timer||this.stopped)return;
    this.timer=setInterval(()=>void this.maintain().catch(error=>this.host.reportError(error)),5000);
    this.timer.unref();
    await this.maintain();
  }

  maintain():Promise<void>{
    if(this.stopped||!this.host.available())return Promise.resolve();
    if(this.maintenance)return this.maintenance;
    this.maintenance=this.scan().finally(()=>{this.maintenance=undefined;});
    return this.maintenance;
  }

  private async scan(){
    await this.host.quota();
    await this.host.recoverStaleRuns();
    const cards=await this.db.query<{card_id:string}>(`SELECT j.card_id FROM card_ai_comment_jobs j
      WHERE j.status IN ('queued','running')
        AND NOT EXISTS (SELECT 1 FROM card_runs r WHERE r.card_id=j.card_id AND r.status IN ('queued','running'))
        AND NOT EXISTS (SELECT 1 FROM card_ai_runs r WHERE r.card_id=j.card_id AND r.status IN ('queued','running'))
        AND (j.status='running' OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id=j.user_id AND u.preferences->>'codexQueuePaused'='true'))
      GROUP BY j.card_id ORDER BY min(j.created_at),j.card_id`);
    for(const card of cards){
      if(this.stopped)break;
      if(this.dispatches.size>=this.capacity)await Promise.race([...this.dispatches.values()].map(dispatch=>dispatch.catch(()=>undefined)));
      void this.drain(card.card_id).catch(error=>this.host.reportError(error));
    }
  }

  drain(cardId:string):Promise<void>{
    const existing=this.dispatches.get(cardId);
    if(existing)return existing;
    if(this.stopped||!this.host.available()||this.dispatches.size>=this.capacity)return Promise.resolve();
    const dispatch=Promise.resolve().then(()=>this.dispatch(cardId)).finally(()=>this.dispatches.delete(cardId));
    this.dispatches.set(cardId,dispatch);
    return dispatch;
  }

  async stop(){
    this.stopped=true;
    if(this.timer)clearInterval(this.timer);
    await Promise.allSettled([this.maintenance,...this.dispatches.values()]);
  }

  async paused(userId:string){
    if(!this.host.providerAvailable())return true;
    await this.host.quota();
    const row=await this.db.one<{paused:boolean}>("SELECT COALESCE(preferences->>'codexQueuePaused','false')='true' AS paused FROM users WHERE id=$1",[userId]);
    return row?.paused||false;
  }

  private async active(cardId:string){
    const result=await this.db.one<{active:boolean}>(`SELECT EXISTS(SELECT 1 FROM card_runs WHERE card_id=$1 AND status IN ('queued','running'))
      OR EXISTS(SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status IN ('queued','running')) AS active`,[cardId]);
    return Boolean(result?.active);
  }

  private async recoverJobs(cardId:string){
    // New jobs can be reconciled without rerunning a completed or cancelled prompt.
    const recovered=await this.db.query<{user_id:string}>(`UPDATE card_ai_comment_jobs j
      SET status=CASE WHEN r.status IN ('success','waiting_answer') THEN 'success' ELSE 'error' END,
          error=CASE WHEN r.status IN ('success','waiting_answer') THEN NULL ELSE COALESCE(r.error,'A execução do comentário foi interrompida.') END,
          finished_at=now()
      FROM card_ai_runs r WHERE j.card_id=$1 AND j.status='running' AND r.card_id=j.card_id
        AND r.source='comment' AND r.request_key=$2||j.comment_id::text
        AND r.status IN ('success','waiting_answer','cancelled','error') RETURNING j.user_id`,[cardId,commentPromptKeyPrefix]);
    // Preserve recovery of interrupted legacy jobs and dispatches that never created a run.
    await this.db.query(`UPDATE card_ai_comment_jobs j SET status='queued',started_at=NULL,error=NULL
      WHERE j.card_id=$1 AND j.status='running' AND j.answer_comment_id IS NULL
        AND (j.started_at IS NULL OR j.started_at < now()-interval '2 minutes')
        AND NOT EXISTS (SELECT 1 FROM card_ai_runs r WHERE r.card_id=j.card_id AND r.source='comment' AND r.request_key=$2||j.comment_id::text)`,[cardId,commentPromptKeyPrefix]);
    for(const job of recovered)await this.host.commentChanged(cardId,job.user_id).catch(error=>this.host.reportError(error));
  }

  private async dispatch(cardId:string){
    if(this.stopped||!this.host.available())return;
    const client=await this.db.pool.connect();
    const lockName=`orbit-comment-queue:${cardId}`;
    let locked=false;
    try{
      locked=Boolean((await client.query<{locked:boolean}>('SELECT pg_try_advisory_lock(hashtext($1)::bigint) AS locked',[lockName])).rows[0]?.locked);
      if(!locked||this.stopped||await this.active(cardId))return;
      await this.recoverJobs(cardId);
      await this.host.quota();
      if(this.stopped||!this.host.available())return;
      const job=await this.db.one<CommentJob>(`WITH next_job AS (
        SELECT comment_id FROM card_ai_comment_jobs WHERE card_id=$1 AND status='queued'
          AND NOT EXISTS (SELECT 1 FROM card_ai_comment_jobs running WHERE running.card_id=$1 AND running.status='running')
          AND NOT EXISTS (SELECT 1 FROM users WHERE id=card_ai_comment_jobs.user_id AND preferences->>'codexQueuePaused'='true')
        ORDER BY created_at,comment_id FOR UPDATE SKIP LOCKED LIMIT 1
      ) UPDATE card_ai_comment_jobs jobs SET status='running',started_at=now(),error=NULL
        FROM next_job WHERE jobs.comment_id=next_job.comment_id RETURNING jobs.comment_id,jobs.card_id,jobs.user_id,jobs.project_id,jobs.model,jobs.effort`,[cardId]);
      if(!job)return;
      try{
        await this.host.commentChanged(cardId,job.user_id);
        const comment=await this.db.one<{body:string}>('SELECT body FROM comments WHERE id=$1',[job.comment_id]);
        if(!comment)throw new Error('O comentário que iniciou esta resposta não existe mais.');
        await this.host.execute({...job,authorLabel:replyAuthorLabel(job.model,job.effort)},comment.body);
      }catch(error){
        // A concurrent card execution can occupy the card between the check and dispatch.
        if(await this.active(cardId)){
          await this.db.query("UPDATE card_ai_comment_jobs SET status='queued',started_at=NULL,error=NULL WHERE comment_id=$1 AND status='running'",[job.comment_id]);
        }else{
          await this.db.query("UPDATE card_ai_comment_jobs SET status='error',error=$2,finished_at=now() WHERE comment_id=$1 AND status='running'",[job.comment_id,this.host.errorMessage(error)]);
          await this.host.commentChanged(cardId,job.user_id).catch(error=>this.host.reportError(error));
        }
      }
    }finally{
      // Destroy a connection if unlocking fails, so it cannot return a held lock to the pool.
      let reusable=false;
      try{if(locked)await client.query('SELECT pg_advisory_unlock(hashtext($1)::bigint)',[lockName]);reusable=true;}
      finally{client.release(reusable?undefined:true);}
    }
  }
}
