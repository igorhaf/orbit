import {randomUUID} from 'node:crypto';
import {runtimeEnvironment} from './plugin-state.mjs';
import {signedRequest} from './observability.mjs';

/** Fixed metadata from the actual application receipt. Unknown outcomes stay null. */
export function reconciliationObservation(result,before,durationMs,authorityHash,runtimeId,eventId=randomUUID()){
  return {schemaVersion:1,eventId,authorityHash,runtimeId:runtimeId??null,
    status:result?result.ok?'success':'blocked':'failed',durationMs,
    divergencesBefore:before?.discrepancies?.length??null,
    divergencesAfter:result?.after?.discrepancies?.length??null,
    plannedBatches:result?.batches?.length??null,
    verifiedBatches:result?.batches?.filter(batch=>batch.status==='applied'&&batch.verified).length??null,
    blockedBatches:result?.batches?.filter(batch=>['blocked','failed','verification-failed'].includes(batch.status)).length??null,
    handoffs:result?.handoffs?.length??null,
    dispatchedRuns:result?.handoffs?new Set(result.handoffs.flatMap(item=>item.run?.runId?[item.run.runId]:[])).size:null,
    dispatchRequested:result?.dispatchRequested??null};
}

export async function callForgeArchitecture(context,operation,body,{actorBootstrap,actorEmail},{request=fetch,readEnvironment=runtimeEnvironment}={}){
  if(!actorBootstrap&&!actorEmail)return {status:'not-recorded',reason:'actor-not-specified'};
  try{
    const workspace=context.config.runtimes.find(runtime=>runtime.id==='prod');
    if(!workspace)return {status:'unavailable',reason:'workspace-not-configured'};
    const env=readEnvironment(context.root,workspace);
    const actor=actorBootstrap?env.ORBIT_BOOTSTRAP_ROOT_EMAIL:actorEmail;
    if(typeof actor!=='string'||!/^\S+@\S+\.\S+$/.test(actor)||actor.length>254)return {status:'unavailable',reason:'actor-not-configured'};
    const payload={operation,actorEmail:actor,...body};
    const signed=signedRequest(env.ORBIT_FORGE_CODEX_ORIGIN||process.env.ORBIT_FORGE_CODEX_ORIGIN||'',env.ORBIT_FORGE_CODEX_SECRET||process.env.ORBIT_FORGE_CODEX_SECRET||'',payload,env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP==='1');
    const response=await request(signed);
    if(!response.ok){await response.body?.cancel().catch(()=>{});return {status:'unavailable',reason:`gateway-http-${response.status}`};}
    return {status:'available',receipt:await response.json()};
  }catch{return {status:'unavailable',reason:'gateway-unreachable'};}
}

export async function publishForgeObservation(context,operation,observation,actor,dependencies){
  const result=await callForgeArchitecture(context,operation,{observation},actor,dependencies);
  if(result.status!=='available')return result;
  const receipt=result.receipt;
  if(receipt?.status!=='recorded'||receipt.eventId!==observation.eventId)return {status:'unavailable',reason:'invalid-receipt'};
  return {status:'recorded',eventId:receipt.eventId};
}

export function publishReconciliation(context,observation,actor,dependencies){
  return publishForgeObservation(context,'dsr_observation',observation,actor,dependencies);
}
