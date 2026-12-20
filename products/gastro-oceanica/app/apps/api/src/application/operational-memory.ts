import {assertContextManifestIntegrity,hashContextValue,type ContextManifest,type ContextManifestIdentity,type ContextSource} from '../execution/context-manifest';
import type {ContextCompileBlock} from '../execution/context-compiler';
import {contextRetentionPolicy} from '../execution/context-retention';
import type {MemorySelection,OperationalMemoryResult,OperationalMemorySource} from '../ports/operational-memory';

const memoryLimit=contextRetentionPolicy.operationalMemory.selectionLimit;
const terminalStatuses={card_runs:new Set(['success','failed','cancelled']),card_ai_runs:new Set(['success','error','cancelled'])};
export function newOperationalMemorySelection():MemorySelection{return {schemaVersion:1,cutoff:new Date().toISOString()}}
export function operationalMemorySelection(manifest:ContextManifest|null|undefined):MemorySelection|null{
  const value=manifest?.configuration.operationalMemory;
  if(value===undefined)return null;
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schemaVersion!==1||typeof value.cutoff!=='string'||!Number.isFinite(Date.parse(value.cutoff)))throw new Error('Captura de memória operacional inválida.');
  return {schemaVersion:1,cutoff:value.cutoff};
}

/** Assemble bounded historical evidence from the approved source and host sanitizer. */
export async function selectOperationalMemory(read:OperationalMemorySource,redact:(text:string)=>string,scope:ContextManifestIdentity,selection:MemorySelection|null):Promise<OperationalMemoryResult|null>{
  if(!selection||!scope.workspaceId||!scope.cardRevision)return null;
  const cutoff=Date.parse(selection.cutoff);
  if(!Number.isFinite(cutoff))throw new Error('Captura de memória operacional inválida.');
  const rows=(await read(scope,selection,memoryLimit)).slice(0,memoryLimit);
  const identifier=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9_.:/+-]{1,100}$/.test(value)?redact(value):null;
  const sources:ContextSource[]=[];
  const blocks:ContextCompileBlock[]=[];
  for(const row of rows){
    try{assertContextManifestIntegrity(row.manifest)}catch{continue;}
    const previous=row.manifest.identity;
    if(row.integrity_hash!==row.manifest.integrityHash||previous.queue!==row.queue||previous.runId!==row.run_id||previous.runId===scope.runId||previous.cardId!==scope.cardId||previous.actorId!==scope.actorId||previous.projectId!==scope.projectId||previous.workspaceId!==scope.workspaceId||previous.runtimeId!==scope.runtimeId||!previous.cardRevision||previous.cardRevision>=scope.cardRevision||!terminalStatuses[row.queue]?.has(row.status))continue;
    if(!(row.finished_at instanceof Date)||!Number.isFinite(row.finished_at.getTime())||row.finished_at.getTime()>cutoff)continue;
    const configuration=row.manifest.configuration;
    const collaborator=configuration.collaborationAgent;
    if(collaborator&&typeof collaborator==='object'&&!Array.isArray(collaborator)&&collaborator.strategy==='registered_review')continue;
    const principal=configuration.principalAgent as {agentId?:unknown}|undefined;
    const record={queue:row.queue,runId:row.run_id,manifestId:row.id,manifestHash:row.integrity_hash,cardRevision:previous.cardRevision,status:row.status,executor:identifier(previous.executor),model:identifier(row.model),agent:identifier(row.agent??principal?.agentId),effort:identifier(configuration.effort)};
    const id=`memory:${row.queue}:${row.run_id}`;
    sources.push({schemaVersion:1,id,type:'operational_memory',origin:'terminal_execution_manifest',resourceId:row.id,ownerId:scope.actorId,scope:{runtimeId:scope.runtimeId,projectId:scope.projectId,workspaceId:scope.workspaceId,actorId:scope.actorId},version:String(previous.cardRevision),contentHash:hashContextValue(record),availability:'available',required:false,selectionReason:'bounded_actor_card_revision_history',dependencies:[],trust:'historical',provenance:{manifestHash:row.integrity_hash,runId:row.run_id}});
    blocks.push({id,section:'history',sourceIds:[id],text:JSON.stringify(record),required:false,priority:'historical',kind:'structured'});
  }
  return {sources,blocks,metadata:{...selection,selectedCount:sources.length,candidateCount:rows.length,limit:memoryLimit}};
}
