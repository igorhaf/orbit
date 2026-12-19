import type {PoolClient} from 'pg';
import type {DatabasePort} from '../../database-port';
import type {IsolatedCheckoutRequest} from '../../execution/isolated-checkout';

type RejectPrompt=(message:string,status?:number)=>never;
export type CardPromptEffort='low'|'medium'|'high'|'xhigh';
export type PendingCardPromptRun={id:string;user_id:string;project_id:string;model:string;effort:CardPromptEffort;codex_session_id:string|null;output:string;multiple_agents:boolean;checkout_request?:IsolatedCheckoutRequest|null};
type ReplayedRun={id:string;project_id:string;model:string;effort:CardPromptEffort;status:string;multiple_agents:boolean};

export const commentPromptKeyPrefix='orbit-comment:';
export const commentPromptRequestKey=(commentId:string)=>`${commentPromptKeyPrefix}${commentId}`;

export function cardPromptRequestKey(value:unknown,commentId:string|undefined,reject:RejectPrompt){
  const key=commentId?commentPromptRequestKey(commentId):value;
  if(key!==undefined&&(typeof key!=='string'||!key||key.length>150))return reject('Chave de execução inválida.');
  if(!commentId&&typeof key==='string'&&key.startsWith(commentPromptKeyPrefix))return reject('Chave reservada para comentários.');
  return key as string|undefined;
}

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
