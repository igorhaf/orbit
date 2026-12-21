import {isDeepStrictEqual} from 'node:util';
import type {PoolClient} from 'pg';
import type {Db} from '../db';
import type {RunContext,Step,StepResult} from '../delivery/contracts';
import type {DeliveryPipeline,DeliveryRun,DeliveryRunStore,DeliveryTarget,PersistedDeliveryStep,PreparedDeliveryRun} from '../ports/delivery-run';

const bounded=(value:unknown)=>typeof value==='string'?value.slice(0,64000):'';

export class PostgresDeliveryRunStore implements DeliveryRunStore {
  constructor(private readonly db:Db){}
  private async transaction<T>(action:(client:PoolClient)=>Promise<T>):Promise<T>{
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await action(client);await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
  private async audit(client:PoolClient,runId:string,stepId:string|null,actorId:string,event:string,details:Record<string,unknown>={}){
    await client.query('INSERT INTO delivery_audit(run_id,step_id,actor_id,event,details) VALUES($1,$2,$3,$4,$5::jsonb)',[runId,stepId,actorId,event,JSON.stringify(details)]);
  }
  steps(pipelineId:string){return this.db.query<Step>('SELECT * FROM delivery_steps WHERE pipeline_id=$1 ORDER BY position',[pipelineId]);}
  target(targetId:string,projectId:string,userId:string){return this.db.one<DeliveryTarget>('SELECT t.environment_id,t.server_id,t.repository_id,t.git_remote_id,t.git_branch FROM delivery_targets t JOIN ai_projects p ON p.id=t.project_id WHERE t.id=$1 AND t.project_id=$2 AND p.owner_id=$3',[targetId,projectId,userId]);}
  cardProject(cardId:string,userId:string){return this.db.one<{project_id:string|null}>('SELECT COALESCE(c.ai_project_id,b.ai_default_project_id) AS project_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1 AND b.owner_id=$2',[cardId,userId]);}
  create(input:PreparedDeliveryRun){
    return this.transaction(async client=>{
      const {pipeline,userId,cardId,mode,options,reason,context,steps,bypassedSteps}=input;
      // The editor locks this same pipeline row. Recheck the plan after acquiring
      // the lock, so edits during external preflight cannot change the run.
      const current=(await client.query<DeliveryPipeline>('SELECT id,project_id,owner_id,enabled,execution_policy FROM delivery_pipelines WHERE id=$1 AND owner_id=$2 FOR UPDATE',[pipeline.id,userId])).rows[0];
      if(!current||!current.enabled||current.project_id!==pipeline.project_id||!isDeepStrictEqual(current.execution_policy,pipeline.execution_policy))throw new Error('A configuração da pipeline mudou durante a validação.');
      const currentSteps=(await client.query<Step>('SELECT * FROM delivery_steps WHERE pipeline_id=$1 ORDER BY position',[pipeline.id])).rows;
      if(!isDeepStrictEqual(currentSteps,steps))throw new Error('Os steps da pipeline mudaram durante a validação.');
      if(cardId){
        const card=(await client.query<{project_id:string|null}>('SELECT COALESCE(c.ai_project_id,b.ai_default_project_id) AS project_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1 AND b.owner_id=$2 FOR SHARE OF c,l,b',[cardId,userId])).rows[0];
        if(!card||card.project_id!==pipeline.project_id)throw new Error('Card não pertence ao projeto.');
      }
      const run=(await client.query<DeliveryRun>('INSERT INTO delivery_runs(pipeline_id,project_id,card_id,triggered_by,trigger_type,trigger_key,mode,status,context,bypass_options,bypass_reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11) ON CONFLICT DO NOTHING RETURNING *',[pipeline.id,pipeline.project_id,cardId,userId,'manual',null,mode,'queued',JSON.stringify(context),JSON.stringify(options),reason])).rows[0];
      if(!run)throw new Error('Execução duplicada.');
      await client.query(`INSERT INTO delivery_step_runs(run_id,step_id,step_snapshot,status)
        SELECT $1,(step.value->>'id')::uuid,step.value,'pending' FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS step(value,ordinal) ORDER BY step.ordinal`,[run.id,JSON.stringify(steps)]);
      await this.audit(client,run.id,null,userId,'pipeline.started',{mode,trigger:'manual',cardId,reason:run.bypass_reason});
      if(mode==='bypass')await this.audit(client,run.id,null,userId,'pipeline.bypass.started',{options,reason:run.bypass_reason,bypassedSteps});
      return run;
    });
  }
  claim(runId:string){return this.db.one<DeliveryRun>("UPDATE delivery_runs SET status='running' WHERE id=$1 AND status='queued' RETURNING *",[runId]);}
  runSteps(runId:string){return this.db.query<PersistedDeliveryStep>("SELECT step_id,step_snapshot,status FROM delivery_step_runs WHERE run_id=$1 ORDER BY (step_snapshot->>'position')::int",[runId]);}
  async bypassStep(run:DeliveryRun,step:Step){await this.transaction(async client=>{
    await client.query("UPDATE delivery_step_runs SET status='bypassed',started_at=now(),finished_at=now(),metadata=$3::jsonb WHERE run_id=$1 AND step_id=$2",[run.id,step.id,JSON.stringify({reason:run.bypass_reason,by:run.triggered_by,policy:step.bypass_policy})]);
    await this.audit(client,run.id,step.id,run.triggered_by,'step.bypassed',{reason:run.bypass_reason});
    if(step.type==='approval.wait')await this.audit(client,run.id,step.id,run.triggered_by,'approval.bypassed',{reason:run.bypass_reason});
  });}
  async beginStep(run:DeliveryRun,step:Step){await this.transaction(async client=>{
    await client.query('UPDATE delivery_runs SET current_step_id=$2 WHERE id=$1',[run.id,step.id]);
    const changed=await client.query("UPDATE delivery_step_runs SET status='running',started_at=now() WHERE run_id=$1 AND step_id=$2 RETURNING id",[run.id,step.id]);
    if(!changed.rows.length)throw new Error('Snapshot do step indisponível.');
    await this.audit(client,run.id,step.id,run.triggered_by,'step.started');
    if(step.type==='deploy.execute')await this.audit(client,run.id,step.id,run.triggered_by,'deployment.started');
    if(step.type==='promotion.execute')await this.audit(client,run.id,step.id,run.triggered_by,'promotion.started');
  });}
  async nextAttempt(runId:string,stepId:string,attempt:number){await this.db.query('UPDATE delivery_step_runs SET attempt=$3 WHERE run_id=$1 AND step_id=$2',[runId,stepId,attempt]);}
  async requestApproval(run:DeliveryRun,step:Step){await this.transaction(async client=>{
    await client.query("UPDATE delivery_step_runs SET status='waiting' WHERE run_id=$1 AND step_id=$2",[run.id,step.id]);
    await client.query('INSERT INTO delivery_approvals(run_id,step_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[run.id,step.id]);
    await client.query("UPDATE delivery_runs SET status='waiting_approval' WHERE id=$1",[run.id]);
    await this.audit(client,run.id,step.id,run.triggered_by,'approval.requested');
  });}
  async completeStep(run:DeliveryRun,step:Step,result:StepResult,context:RunContext,attempt:number){await this.transaction(async client=>{
    await client.query("UPDATE delivery_step_runs SET status='success',finished_at=now(),exit_code=$3,stdout=$4,stderr=$5,outputs=$6::jsonb,attempt=$7 WHERE run_id=$1 AND step_id=$2",[run.id,step.id,result.exitCode??0,bounded(result.stdout),bounded(result.stderr),JSON.stringify(result.outputs||{}),attempt]);
    await client.query('UPDATE delivery_runs SET context=$2::jsonb WHERE id=$1',[run.id,JSON.stringify(context)]);
    await this.audit(client,run.id,step.id,run.triggered_by,'step.completed');
    if(step.type==='deploy.execute')await this.audit(client,run.id,step.id,run.triggered_by,'deployment.completed');
    if(step.type==='promotion.execute')await this.audit(client,run.id,step.id,run.triggered_by,'promotion.completed');
  });}
  async failStep(run:DeliveryRun,step:Step,message:string){await this.transaction(async client=>{
    await client.query("UPDATE delivery_step_runs SET status='failed',finished_at=now(),error=$3 WHERE run_id=$1 AND step_id=$2",[run.id,step.id,message]);
    await this.audit(client,run.id,step.id,run.triggered_by,'step.failed',{error:message});
  });}
  async failRun(run:DeliveryRun,message:string,onlyRunning:boolean){await this.transaction(async client=>{
    const changed=await client.query("UPDATE delivery_runs SET status='failed',error=$2,finished_at=now() WHERE id=$1 AND (NOT $3::boolean OR status='running') RETURNING id",[run.id,message,onlyRunning]);
    if(changed.rows.length)await this.audit(client,run.id,null,run.triggered_by,'pipeline.failed',{error:message});
  });}
  async completeRun(run:DeliveryRun){await this.transaction(async client=>{
    await client.query("UPDATE delivery_runs SET status='success',current_step_id=NULL,finished_at=now() WHERE id=$1",[run.id]);
    await this.audit(client,run.id,null,run.triggered_by,'pipeline.completed');
  });}
  async decide(userId:string,runId:string,approve:boolean,prepare:(step:Step)=>Promise<string|null>){await this.transaction(async client=>{
    const run=(await client.query<DeliveryRun>('SELECT r.* FROM delivery_runs r JOIN delivery_pipelines p ON p.id=r.pipeline_id WHERE r.id=$1 AND p.owner_id=$2 FOR UPDATE',[runId,userId])).rows[0];
    if(!run||run.status!=='waiting_approval'||!run.current_step_id)throw new Error('Aprovação indisponível.');
    const current=run.current_step_id;
    const row=(await client.query<PersistedDeliveryStep>('SELECT step_snapshot,step_id,status FROM delivery_step_runs WHERE run_id=$1 AND step_id=$2',[runId,current])).rows[0];
    if(!row||row.status!=='waiting'||row.step_snapshot.id!==current||row.step_snapshot.pipeline_id!==run.pipeline_id)throw new Error('Step de aprovação ausente.');
    const note=await prepare(row.step_snapshot);
    const approved=await client.query(`UPDATE delivery_approvals SET ${approve?'approved_at':'rejected_at'}=now(),${approve?'approved_by':'rejected_by'}=$3,comment=$4 WHERE run_id=$1 AND step_id=$2 RETURNING id`,[runId,current,userId,note]);
    if(!approved.rows.length)throw new Error('Aprovação indisponível.');
    await client.query('UPDATE delivery_step_runs SET status=$3,finished_at=now() WHERE run_id=$1 AND step_id=$2',[runId,current,approve?'success':'rejected']);
    await client.query("UPDATE delivery_runs SET status=$2::varchar,finished_at=CASE WHEN $2::varchar='rejected' THEN now() ELSE NULL END WHERE id=$1",[runId,approve?'queued':'rejected']);
    await this.audit(client,runId,current,userId,approve?'approval.approved':'approval.rejected',{comment:note});
  });}
  async detail(userId:string,runId:string){
    const run=await this.db.one<DeliveryRun>('SELECT r.*,p.name AS pipeline_name FROM delivery_runs r JOIN delivery_pipelines p ON p.id=r.pipeline_id WHERE r.id=$1 AND p.owner_id=$2',[runId,userId]);
    if(!run)return null;
    const [steps,approvals,audit]=await Promise.all([
      this.db.query("SELECT id,step_id,step_snapshot,status,attempt,started_at,finished_at,exit_code,stdout,stderr,error,outputs,metadata FROM delivery_step_runs WHERE run_id=$1 ORDER BY (step_snapshot->>'position')::int",[runId]),
      this.db.query('SELECT step_id,requested_at,approved_at,rejected_at,approved_by,rejected_by,comment FROM delivery_approvals WHERE run_id=$1',[runId]),
      this.db.query('SELECT step_id,actor_id,event,details,created_at FROM delivery_audit WHERE run_id=$1 ORDER BY id',[runId]),
    ]);
    return {...run,steps,approvals,audit};
  }
  list(userId:string,projectId:string){return this.db.query('SELECT r.id,r.pipeline_id,p.name AS pipeline_name,r.card_id,r.trigger_type,r.mode,r.status,r.bypass_reason,r.current_step_id,r.triggered_by,r.started_at,r.finished_at FROM delivery_runs r JOIN delivery_pipelines p ON p.id=r.pipeline_id WHERE r.project_id=$1 AND p.owner_id=$2 ORDER BY r.created_at DESC LIMIT 100',[projectId,userId]);}
  cancel(userId:string,runId:string){return this.transaction(async client=>{
    const row=await client.query("UPDATE delivery_runs SET status=$3,finished_at=now() WHERE id=$1 AND triggered_by=$2 AND status IN ('queued','waiting_approval') RETURNING id",[runId,userId,'cancelled']);
    if(!row.rows.length)return false;
    await this.audit(client,runId,null,userId,'pipeline.cancelled');return true;
  });}
  queued(){return this.db.query<{id:string}>('SELECT id FROM delivery_runs WHERE status=$1 ORDER BY created_at LIMIT 100',['queued']);}
}
