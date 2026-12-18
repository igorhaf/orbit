import {createHash,randomUUID} from 'node:crypto';
import {Db} from '../db';
import {redact,scrub} from './security';
import {validateWriteScope} from './file-scope';

import {assertForgeExecutor,forgeRunDispatchDigest,type ForgeRunDispatch} from './forge-run-contract';

export type WorkspaceRunInput=ForgeRunDispatch;
export type WorkspaceRun={source_run_id:string;source_card_id:string;source_project_id:string;actor_id:string;forge_project_id:string;card_revision:number;context_manifest_id:string;context_manifest_hash:string;prompt_hash:string;dispatch_digest:string;input:WorkspaceRunInput;status:string;stage:string;worker_id:string|null;cancel_requested:boolean};

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha256=/^[0-9a-f]{64}$/;
const permissions=new Set(['ai.read','ai.write','filesystem.read','filesystem.write','process.execute']);
function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>`${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value);
}
export const workspaceRunDigest=forgeRunDispatchDigest;
function evidenceHash(value:unknown){return createHash('sha256').update(canonical(value)).digest('hex')}
export function sealRunOutput(value:unknown){
  const output=scrub(value) as Record<string,unknown>;
  if(output&&typeof output==='object'&&output.fileScopeEvidence)output.fileScopeEvidenceHash=evidenceHash(output.fileScopeEvidence);
  return output;
}
export function verifiedRunOutput(value:unknown){
  if(!value||typeof value!=='object'||Array.isArray(value))return value;
  const output={...value as Record<string,unknown>};
  if(output.fileScopeEvidence){
    if(typeof output.fileScopeEvidenceHash!=='string'||output.fileScopeEvidenceHash!==evidenceHash(output.fileScopeEvidence)){
      output.fileScopeEvidence={version:1,status:'unavailable',reason:'integrity_unverified'};
      delete output.fileScopeEvidenceHash;
    }
  }
  return output;
}
export function validateWorkspaceRunInput(value:unknown):WorkspaceRunInput{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Snapshot de execução inválido.');
  const input=value as Record<string,unknown>;
  const keys=['sourceRuntime','sourceRunId','sourceCardId','sourceProjectId','actorId','cardRevision','developmentFacetRevision','developmentFacetHash','contextManifestId','contextManifestHash','promptHash','dispatchDigest','title','prompt','workingDirectory','action','permissions','writeScope','model','agent','executor','integrations','contextDeliveryHash','projectChecksHash','recoveryEnabled'];
  if(Object.keys(input).some(key=>!keys.includes(key))||input.sourceRuntime!=='prod'||
    ![input.sourceRunId,input.sourceCardId,input.sourceProjectId,input.actorId,input.contextManifestId].every(item=>typeof item==='string'&&uuid.test(item))||
    !Number.isSafeInteger(input.cardRevision)||Number(input.cardRevision)<1||
    !Number.isSafeInteger(input.developmentFacetRevision)||Number(input.developmentFacetRevision)<1||
    ![input.developmentFacetHash,input.contextManifestHash,input.promptHash,input.dispatchDigest].every(item=>typeof item==='string'&&sha256.test(item))||
    typeof input.title!=='string'||!input.title.trim()||input.title.length>500||typeof input.prompt!=='string'||!input.prompt.trim()||Buffer.byteLength(input.prompt,'utf8')>750_000||
    typeof input.workingDirectory!=='string'||input.workingDirectory.length>1000||input.workingDirectory.includes('\0')||input.workingDirectory.includes('\\')||input.workingDirectory.startsWith('/')||
    (input.model!==undefined&&(typeof input.model!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(input.model)))||
    (input.agent!==undefined&&(typeof input.agent!=='string'||!/^[a-z][a-z0-9_-]{0,79}$/.test(input.agent)))||
    [input.contextDeliveryHash,input.projectChecksHash].some(hash=>hash!==undefined&&(typeof hash!=='string'||!sha256.test(hash)))||
    (input.recoveryEnabled!==undefined&&(input.recoveryEnabled!==true||input.executor==='plugin'))||
    (input.executor==='plugin'&&input.contextDeliveryHash!==undefined)||
    (input.executor!==undefined&&input.executor!=='codex'&&input.executor!=='plugin')||
    (input.integrations!==undefined&&!Array.isArray(input.integrations))||!Array.isArray(input.permissions)||input.permissions.length>10||input.permissions.some(permission=>typeof permission!=='string'||!permissions.has(permission))||
    (!Array.isArray(input.writeScope)||!input.writeScope.length||input.writeScope.length>100||input.writeScope.some(path=>typeof path!=='string'||!path||path.length>1000))){
    throw new Error('Snapshot de execução fora do contrato.');
  }
  const parsed=input as unknown as WorkspaceRunInput;
  assertForgeExecutor(parsed);
  if(parsed.writeScope!==undefined)parsed.writeScope=validateWriteScope(parsed.writeScope);
  if(workspaceRunDigest(parsed)!==parsed.dispatchDigest || createHash('sha256').update(parsed.prompt).digest('hex')!==parsed.promptHash)throw new Error('Fingerprint da execução inválido.');
  return parsed;
}

export class WorkspaceRunRepository{
  readonly workerId=`forge-workspace-run:${process.pid}:${randomUUID()}`;
  constructor(private db:Db){}
  async enqueue(input:WorkspaceRunInput,forgeProjectId:string){
    input=validateWorkspaceRunInput(input);
    const previous=await this.db.one<WorkspaceRun>('SELECT * FROM workspace_codex_runs WHERE source_run_id=$1',[input.sourceRunId]);
    if(previous){if(previous.dispatch_digest!==input.dispatchDigest||previous.forge_project_id!==forgeProjectId||previous.actor_id!==input.actorId)throw new Error('ID de execução já associado a outro snapshot.');return previous}
    const run=await this.db.one<WorkspaceRun>(`INSERT INTO workspace_codex_runs(source_run_id,source_runtime,source_card_id,source_project_id,actor_id,forge_project_id,card_revision,context_manifest_id,context_manifest_hash,prompt_hash,dispatch_digest,input)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb) ON CONFLICT(source_run_id) DO NOTHING RETURNING *`,
      [input.sourceRunId,input.sourceRuntime,input.sourceCardId,input.sourceProjectId,input.actorId,forgeProjectId,input.cardRevision,input.contextManifestId,input.contextManifestHash,input.promptHash,input.dispatchDigest,JSON.stringify(input)]);
    const stored=run||await this.db.one<WorkspaceRun>('SELECT * FROM workspace_codex_runs WHERE source_run_id=$1',[input.sourceRunId]);
    if(!stored||stored.dispatch_digest!==input.dispatchDigest||stored.forge_project_id!==forgeProjectId||stored.actor_id!==input.actorId)throw new Error('Execução concorrente incompatível.');
    if(run)await this.log(input.sourceRunId,'queued','Execução recebida do Workspace.');
    return stored;
  }
  async claim(){
    const client=await this.db.pool.connect();try{
      await client.query('BEGIN');
      // Heartbeats run every two seconds. Expired workers are failed, never resumed;
      // physical ownership markers remain for the coordinator to quarantine.
      await client.query(`WITH interrupted AS (
        UPDATE workspace_codex_runs SET status='failed',stage='failed',
          error='Worker remoto interrompido ou heartbeat expirado. Revise o checkout; marcadores de ownership exigem quarentena.',finished_at=now()
        WHERE status='running' AND (heartbeat_at IS NULL OR heartbeat_at < now()-interval '2 minutes')
        RETURNING source_run_id
      ) INSERT INTO workspace_codex_run_logs(source_run_id,stage,message)
        SELECT source_run_id,'failed','Worker remoto interrompido ou heartbeat expirado. Revise o checkout; marcadores de ownership exigem quarentena.' FROM interrupted`);
      const run=(await client.query<WorkspaceRun>(`UPDATE workspace_codex_runs SET status='running',stage='authorization',worker_id=$1,started_at=now(),heartbeat_at=now()
        WHERE source_run_id=(SELECT source_run_id FROM workspace_codex_runs WHERE status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,[this.workerId])).rows[0];
      if(run)await client.query("INSERT INTO workspace_codex_run_logs(source_run_id,stage,message) VALUES($1,'started','Execução remota iniciada no Forge.')",[run.source_run_id]);
      await client.query('COMMIT');return run;
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async stage(id:string,stage:string,message:string){
    const client=await this.db.pool.connect();try{await client.query('BEGIN');const row=await client.query("UPDATE workspace_codex_runs SET stage=$2,heartbeat_at=now() WHERE source_run_id=$1 AND status='running' AND worker_id=$3 RETURNING source_run_id",[id,stage,this.workerId]);if(!row.rowCount)throw new Error('A execução remota deixou de pertencer ao worker.');await client.query('INSERT INTO workspace_codex_run_logs(source_run_id,stage,message) VALUES($1,$2,$3)',[id,stage,redact(message)]);await client.query('COMMIT')}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async heartbeat(id:string,signal:AbortController){
    const row=await this.db.one<{cancel_requested:boolean}>("UPDATE workspace_codex_runs SET heartbeat_at=now() WHERE source_run_id=$1 AND status='running' AND worker_id=$2 RETURNING cancel_requested",[id,this.workerId]);
    if(!row)signal.abort(new Error('A execução remota deixou de pertencer ao worker.'));else if(row.cancel_requested)signal.abort(new Error('Execução cancelada pelo Workspace.'));
  }
  async finish(id:string,status:'success'|'failed'|'cancelled',output?:{summary:string;outputs:{type:string;label?:string;value:unknown}[];fileScopeEvidence?:unknown},error?:string){
    const client=await this.db.pool.connect();try{
      await client.query('BEGIN');const lock=(await client.query('SELECT status,cancel_requested,worker_id FROM workspace_codex_runs WHERE source_run_id=$1 FOR UPDATE',[id])).rows[0];
      if(!lock||lock.worker_id!==this.workerId||lock.status!=='running'){await client.query('COMMIT');return}
      if(lock.cancel_requested)status='cancelled';
      if(status!=='success'&&output&&'fileScopeEvidence' in output)output={...output,fileScopeEvidence:{version:1,status:'unavailable',reason:'execution_or_lease_failed'}};
      await client.query('UPDATE workspace_codex_runs SET status=$2,stage=$2,output=$3::jsonb,error=$4,finished_at=now(),heartbeat_at=now() WHERE source_run_id=$1',[id,status,output?JSON.stringify(sealRunOutput(output)):null,error?redact(error):null]);
      await client.query('INSERT INTO workspace_codex_run_logs(source_run_id,stage,message) VALUES($1,$2,$3)',[id,status,error?redact(error):`Execução ${status}.`]);
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async cancel(actorId:string,sourceRunId:string,forgeProjectId:string){
    const client=await this.db.pool.connect();try{await client.query('BEGIN');const row=(await client.query("UPDATE workspace_codex_runs SET cancel_requested=true,status=CASE WHEN status='queued' THEN 'cancelled' ELSE status END,stage=CASE WHEN status='queued' THEN 'cancelled' ELSE stage END,finished_at=CASE WHEN status='queued' THEN now() ELSE finished_at END WHERE source_run_id=$1 AND actor_id=$2 AND forge_project_id=$3 RETURNING source_run_id,status",[sourceRunId,actorId,forgeProjectId])).rows[0];if(row?.status==='cancelled')await client.query("INSERT INTO workspace_codex_run_logs(source_run_id,stage,message) VALUES($1,'cancelled','Cancelada pelo Workspace antes de iniciar.')",[sourceRunId]);await client.query('COMMIT');return row||null}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async detail(actorId:string,sourceRunId:string,forgeProjectId:string,afterLogId='0'){
    const run=await this.db.one<WorkspaceRun&{output:unknown;error:string|null;created_at:string;started_at:string|null;finished_at:string|null}>('SELECT * FROM workspace_codex_runs WHERE source_run_id=$1 AND actor_id=$2 AND forge_project_id=$3',[sourceRunId,actorId,forgeProjectId]);
    if(!run)return null;
    if(!/^\d{1,20}$/.test(afterLogId))throw new Error('Cursor de eventos inválido.');
    const logs=await this.db.query<{id:string|number;stage:string;message:string;created_at:string}>('SELECT id,stage,message,created_at FROM workspace_codex_run_logs WHERE source_run_id=$1 AND id>$2::bigint ORDER BY id LIMIT 500',[sourceRunId,afterLogId]);
    const cursor=logs.length?String(logs[logs.length-1]!.id):afterLogId;
    return {id:run.source_run_id,status:run.status,stage:run.stage,output:verifiedRunOutput(run.output),error:run.error,created_at:run.created_at,started_at:run.started_at,finished_at:run.finished_at,logs,logsCursor:cursor,logsHasMore:logs.length===500};
  }
  private async log(id:string,stage:string,message:string){await this.db.query('INSERT INTO workspace_codex_run_logs(source_run_id,stage,message) VALUES($1,$2,$3)',[id,stage,redact(message)])}
}
