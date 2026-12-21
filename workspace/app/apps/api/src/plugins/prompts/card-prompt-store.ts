import type {PriorBudgetAttempt} from '../../execution/token-budget';
import type {CardPromptReviewStore} from './card-prompt-run-port';
import {cardRevisionFreshnessSql} from '../../infrastructure/card-revision-query';
import {diagnoseToolFailures,type ToolCommandActivity} from '../../tool-diagnostics';
import type {PoolClient} from 'pg';
import type {DatabasePort} from '../../database-port';
import {capturedTokenBudget,recordedPromptBudgetHistorySql,type ExecutionUsage} from '../../execution/token-budget';
import type {StoredContextManifest} from '../../execution/context-manifest';
import type {PromptUsageTracking} from '../ai-port';
import type {IsolatedCheckoutRequest} from '../../execution/isolated-checkout';

type RejectPrompt=(message:string,status?:number)=>never;
import type {CardPromptEffort} from './card-prompt-identity';
export {cardPromptRequestKey,commentPromptKeyPrefix,commentPromptRequestKey,type CardPromptEffort} from './card-prompt-identity';
export type PendingCardPromptRun={id:string;user_id:string;project_id:string;model:string;effort:CardPromptEffort;codex_session_id:string|null;output:string;multiple_agents:boolean;checkout_request?:IsolatedCheckoutRequest|null};
type ReplayedRun={id:string;project_id:string;model:string;effort:CardPromptEffort;status:string;multiple_agents:boolean};

type OwnedReplayedRun=ReplayedRun&{user_id:string};
const replaySql='SELECT id,project_id,model,effort,status,multiple_agents,user_id FROM card_ai_runs WHERE card_id=$1 AND request_key=$2';
function authorizedReplay(previous:OwnedReplayedRun|null|undefined,userId:string,reject:RejectPrompt){
  if(!previous)return null;
  if(previous.user_id!==userId)return reject('Chave de execução já utilizada por outro autor.',409);
  const {id,project_id,model,effort,status,multiple_agents}=previous;
  return {id,project_id,model,effort,status,multiple_agents};
}

/** Fast idempotency check before context material or provider catalog is loaded. */
export async function replayCardPrompt(db:Pick<DatabasePort,'one'>,cardId:string,userId:string,requestKey:string|undefined,resume:boolean,reject:RejectPrompt){
  if(!requestKey||resume)return null;
  return authorizedReplay(await db.one<OwnedReplayedRun>(replaySql,[cardId,requestKey]),userId,reject);
}

export async function admitCardPrompt(db:Pick<DatabasePort,'pool'>,input:{
  cardId:string;cardRevision:number;projectId:string;userId:string;workerId:string;
  model:string;effort:string;prompt:string;source:'comment'|'description';multipleAgents:boolean;
  checkoutRequest?:IsolatedCheckoutRequest;requestKey?:string;resume?:{id:string};
  reject:RejectPrompt;validate?:(client:PoolClient)=>Promise<void>;capture?:(client:PoolClient,runId:string)=>Promise<void>;
}):Promise<{kind:'admitted';id:string}|{kind:'replayed';run:ReplayedRun}>{
  const {cardId,cardRevision,projectId,userId,workerId,model,effort,prompt,source,multipleAgents,checkoutRequest,requestKey,resume,reject}=input;
  const client=await db.pool.connect();
  let discard=false;
  try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[cardId]);
    if(requestKey&&!resume){
      const previous=authorizedReplay((await client.query<OwnedReplayedRun>(replaySql,[cardId,requestKey])).rows[0],userId,reject);
      if(previous){await client.query('COMMIT');return {kind:'replayed',run:previous};}
    }
    const version=(await client.query<{card_revision:number}>('SELECT card_revision FROM cards WHERE id=$1 FOR SHARE',[cardId])).rows[0];
    if(!version||version.card_revision!==cardRevision)reject('O cartão mudou durante a preparação. Atualize e execute novamente.',409);
    await input.validate?.(client);
    let run:{id:string};
    if(resume){
      const resumed=(await client.query<{id:string}>("UPDATE card_ai_runs SET status='queued',prompt=$4,worker_id=$3,heartbeat_at=now(),output=NULL,error=NULL,finished_at=NULL WHERE id=$1 AND card_id=$2 AND user_id=$5 AND status='waiting_answer' AND card_revision=$6 RETURNING id",[resume.id,cardId,workerId,prompt,userId,cardRevision])).rows[0];
      if(!resumed)reject('A execução já foi respondida, cancelada ou pertence a uma revisão antiga. Atualize o cartão; cancele a pergunta antiga antes de executar novamente.',409);
      run=resumed;
    }else{
      const waiting=(await client.query("SELECT id FROM card_ai_runs WHERE card_id=$1 AND status='waiting_answer' LIMIT 1",[cardId])).rows[0];
      if(waiting)reject('Responda ou cancele a pergunta pendente na aba Execução.',409);
      run=(await client.query<{id:string}>("INSERT INTO card_ai_runs(card_id,project_id,user_id,model,effort,prompt,source,worker_id,status,multiple_agents,card_revision,checkout_request,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'queued',$9,$10,$11,$12) RETURNING id",[cardId,projectId,userId,model,effort,prompt,source,workerId,multipleAgents,cardRevision,checkoutRequest?JSON.stringify(checkoutRequest):null,requestKey??null])).rows[0];
    }
    await input.capture?.(client,run.id);
    await client.query('COMMIT');
    return {kind:'admitted',id:run.id};
  }catch(error){try{await client.query('ROLLBACK');}catch{discard=true;}throw error;}
  finally{client.release(discard);}
}

export async function cancelCardPrompt(db:Pick<DatabasePort,'one'>,cardId:string,runId:string,reject:RejectPrompt){
  const cancelled=await db.one<{id:string}>("UPDATE card_ai_runs SET status='cancelled',error='Cancelado pelo usuário.',finished_at=now() WHERE id=$1 AND card_id=$2 AND status IN ('queued','waiting_answer') RETURNING id",[runId,cardId]);
  if(!cancelled){
    const run=await db.one('SELECT status FROM card_ai_runs WHERE id=$1 AND card_id=$2',[runId,cardId]);
    if(!run)reject('Execução não encontrada.',404);
    reject('Somente execuções ainda na fila podem ser canceladas.',409);
  }
  return {ok:true,status:'cancelled' as const};
}

export async function pendingCardPromptAnswer(db:Pick<DatabasePort,'one'>,input:{cardId:string;runId:string;userId:string;answer:unknown;reject:RejectPrompt}){
  const {cardId,runId,userId,answer,reject}=input;
  if(typeof answer!=='string'||!answer.trim()||answer.trim().length>4000)return reject('Informe uma resposta de até 4000 caracteres.');
  const run=await db.one<PendingCardPromptRun>("SELECT id,user_id,project_id,model,effort,codex_session_id,output,multiple_agents,checkout_request FROM card_ai_runs WHERE id=$1 AND card_id=$2 AND status='waiting_answer'",[runId,cardId]);
  if(!run)return reject('A execução não está aguardando resposta.',409);
  if(run.user_id!==userId)return reject('Somente o autor da execução pode responder.',403);
  return {instruction:answer.trim(),run};
}


export async function cardPromptImages(db:Pick<DatabasePort,'query'>,cardId:string){
    const rows=await db.query<{name:string;mime_type:string;data:Buffer}>("SELECT name,mime_type,data FROM attachments WHERE card_id=$1 AND kind='file' AND mime_type IN ('image/png','image/jpeg','image/webp','image/gif','image/avif') AND data IS NOT NULL ORDER BY position,id LIMIT 10",[cardId]);
    return rows.map(row=>({name:row.name,mimeType:row.mime_type,data:row.data}));
  }

export async function cardPromptHistory(db:Pick<DatabasePort,'query'>,cardId:string){return db.query(`SELECT r.id,r.project_id,r.model,r.effort,r.source,r.multiple_agents,r.summary,r.file_changes,r.activities,r.status,r.prompt,r.output,r.error,r.codex_session_id,COALESCE(r.started_at,r.created_at) AS started_at,r.finished_at,r.write_coordination,r.card_revision,r.finished_card_revision,c.card_revision AS current_card_revision,${cardRevisionFreshnessSql('r','c')} AS freshness FROM card_ai_runs r JOIN cards c ON c.id=r.card_id WHERE r.card_id=$1 ORDER BY r.created_at DESC LIMIT 20`,[cardId]);}

export async function cardPromptToolDiagnostics(db:Pick<DatabasePort,'one'|'query'>,userId:string){
    const [latest,failures]=await Promise.all([
      db.one<{status:string;error:string|null;activities:ToolCommandActivity[]|null}>('SELECT status,error,activities FROM card_ai_runs WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1',[userId]),
      db.query<{id:string;card_id:string;board_id:string;card_title:string;board_title:string;status:string;error:string|null;activities:ToolCommandActivity[]|null;created_at:string}>(`SELECT r.id,r.card_id,l.board_id,c.title AS card_title,b.title AS board_title,r.status,r.error,r.activities,r.created_at
        FROM card_ai_runs r JOIN cards c ON c.id=r.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        WHERE r.user_id=$1 AND r.status='error' ORDER BY r.created_at DESC,r.id DESC`,[userId]),
    ]);
    const issues=failures.flatMap(run=>diagnoseToolFailures(run).map(problem=>({run_id:run.id,card_id:run.card_id,board_id:run.board_id,card_title:run.card_title,board_title:run.board_title,created_at:run.created_at,...problem})));
    const status=latest&&['queued','running'].includes(latest.status)?'running':latest&&diagnoseToolFailures(latest).length?'error':'success';
    return {status,issues};
  }

export async function waitingCardPromptAnswers(db:Pick<DatabasePort,'query'>,userId:string){
    return db.query(`SELECT r.id,r.card_id,l.board_id,c.title AS card_title,r.output,r.created_at
      FROM card_ai_runs r JOIN cards c ON c.id=r.card_id JOIN lists l ON l.id=c.list_id
      JOIN board_members bm ON bm.board_id=l.board_id AND bm.user_id=$1
      WHERE r.user_id=$1 AND r.status='waiting_answer' ORDER BY r.created_at,r.id`,[userId]);
  }

export const staleCardPromptMessage='A execução foi interrompida porque o processo responsável deixou de responder.';

export async function recoverStaleCardPrompts(db:Pick<DatabasePort,'query'>){
  return db.query<{id:string;card_id:string;user_id:string;board_id:string}>(`WITH expired AS (
    UPDATE card_ai_runs SET status='error',error=$2,finished_at=now()
    WHERE status IN ('queued','running') AND heartbeat_at < now()-$1::interval
    RETURNING id,card_id,user_id
  ) SELECT expired.id,expired.card_id,expired.user_id,l.board_id
    FROM expired JOIN cards c ON c.id=expired.card_id JOIN lists l ON l.id=c.list_id`,['2 minutes',staleCardPromptMessage]);
}

/** A resumed prompt is another immutable turn of the same request. */
export const promptBudgetHistorySql=`WITH prompts AS (${recordedPromptBudgetHistorySql}),technical AS (
  SELECT r.id,r.status,m.manifest #> '{configuration,tokenBudget}' AS plan,r.output->'aiUsage' AS usage
  FROM card_runs r LEFT JOIN context_run_manifests m ON m.queue='card_runs' AND m.run_id=r.id AND m.turn=0 AND m.id::text=r.input->>'context_manifest_id'
  WHERE r.card_id=$1 AND r.card_revision=$2 AND r.project_id=$3 AND r.executor='codex'
  ORDER BY r.created_at,r.id
) SELECT id,status,plan,usage FROM (SELECT id,status,plan,usage FROM technical UNION ALL SELECT id,status,plan,usage FROM prompts) history ORDER BY id`;

/** Prevent repeated writes or a receipt carrying another turn's plan. */
export async function recordCardPromptUsage(db:DatabasePort,manifestId:string,receipt:ExecutionUsage){
  const serialized=JSON.stringify(receipt);
  const written=await db.query(`INSERT INTO prompt_turn_usage(manifest_id,receipt)
    SELECT id,$2::jsonb FROM context_run_manifests WHERE id=$1 AND queue='card_ai_runs'
      AND manifest #> '{configuration,tokenBudget}'=$2::jsonb->'plan'
    ON CONFLICT(manifest_id) DO NOTHING RETURNING manifest_id`,[manifestId,serialized]);
  if(written.length)return;
  if(!await db.one('SELECT manifest_id FROM prompt_turn_usage WHERE manifest_id=$1 AND receipt=$2::jsonb',[manifestId,serialized]))throw new Error('O recibo de consumo diverge do plano registrado para o turno.');
}

export function cardPromptUsageTracking(db:DatabasePort,record:StoredContextManifest|null):PromptUsageTracking|undefined{
  if(!record)return undefined;
  const plan=capturedTokenBudget(record.manifest);
  return plan?{plan,onReceipt:receipt=>recordCardPromptUsage(db,record.id,receipt)}:undefined;
}

/** Compose the review persistence boundary for this host database. */
export function createCardPromptReviewStore(db:DatabasePort):CardPromptReviewStore{
  return {
    isOwned:async(runId,workerId,cardRevision)=>Boolean(await db.one("SELECT 1 FROM card_ai_runs WHERE id=$1 AND worker_id=$2 AND status='running' AND card_revision=$3",[runId,workerId,cardRevision])),
    permissions:async cardId=>(await db.one<{permissions:string[]}>('SELECT permissions FROM card_execution_configs WHERE card_id=$1',[cardId]))?.permissions,
    admit:async(parent,workerId,repository,build)=>{
      const {identity}=parent.manifest;
      const client=await db.pool.connect();let discard=false;
      try{
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[identity.cardId]);
        const owned=await client.query("SELECT 1 FROM card_ai_runs WHERE id=$1 AND worker_id=$2 AND status='running' FOR UPDATE",[parent.runId,workerId]);
        if(!owned.rows.length)throw new Error('A execução perdeu a autorização de colaboração.');
        const attempts=(await client.query<PriorBudgetAttempt>(promptBudgetHistorySql,[identity.cardId,identity.cardRevision,identity.projectId])).rows;
        const record=await repository.store(client,build(attempts),{parentId:parent.id});
        await client.query('COMMIT');return record;
      }catch(error){try{await client.query('ROLLBACK')}catch{discard=true}throw error}
      finally{client.release(discard)}
    },
    usageTracking:record=>cardPromptUsageTracking(db,record),
  };
}
