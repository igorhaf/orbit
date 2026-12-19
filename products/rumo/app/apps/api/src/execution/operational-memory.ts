import type {Db} from '../db';
import {assertContextManifestIntegrity,hashContextValue,type ContextManifest,type ContextManifestIdentity,type ContextSource} from './context-manifest';
import type {ContextCompileBlock} from './context-compiler';
import {redactContext} from './security';
import {contextRetentionPolicy} from './context-retention';

type MemorySelection={schemaVersion:1;cutoff:string};
type MemoryRow={id:string;queue:'card_runs'|'card_ai_runs';run_id:string;status:string;finished_at:Date;manifest:ContextManifest;integrity_hash:string;model:string|null;agent:string|null};
const memoryLimit=contextRetentionPolicy.operationalMemory.selectionLimit;
const terminalStatuses=new Set(['success','failed','error','cancelled']);
const identifier=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9_.:/+-]{1,100}$/.test(value)?redactContext(value):null;
export function newOperationalMemorySelection():MemorySelection{return {schemaVersion:1,cutoff:new Date().toISOString()}}
export function operationalMemorySelection(manifest:ContextManifest|null|undefined):MemorySelection|null{
  const value=manifest?.configuration.operationalMemory;
  if(value===undefined)return null;
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schemaVersion!==1||typeof value.cutoff!=='string'||!Number.isFinite(Date.parse(value.cutoff)))throw new Error('Captura de memória operacional inválida.');
  return {schemaVersion:1,cutoff:value.cutoff};
}

/** Read only terminal, versioned history for the authorized actor and Card. Never load output, prompts, credentials or session identifiers. */
export async function retrieveOperationalMemory(db:Pick<Db,'query'>,scope:ContextManifestIdentity,selection:MemorySelection|null){
  if(!selection||!scope.workspaceId||!scope.cardRevision)return null;
  const rows=await db.query<MemoryRow>(`WITH authorized AS (
    SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
    JOIN authorized_board_members am ON am.board_id=b.id AND am.user_id=$2
    WHERE c.id=$1 AND b.workspace_id=$4 AND b.closed_at IS NULL AND c.archived_at IS NULL AND l.archived_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
  ), terminal AS (
    SELECT 'card_runs'::text AS queue,r.id,r.status,r.finished_at,r.card_revision,r.input->>'selected_model' AS model,r.agent
    FROM card_runs r JOIN authorized a ON a.id=r.card_id WHERE r.user_id=$2 AND r.project_id=$3 AND r.status IN ('success','failed','cancelled') AND r.finished_at<=$6 AND r.card_revision<$5
    UNION ALL
    SELECT 'card_ai_runs'::text,r.id,r.status,r.finished_at,r.card_revision,r.model,NULL::text
    FROM card_ai_runs r JOIN authorized a ON a.id=r.card_id WHERE r.user_id=$2 AND r.project_id=$3 AND r.status IN ('success','error','cancelled') AND r.finished_at<=$6 AND r.card_revision<$5
  ) SELECT m.id,m.queue,m.run_id,t.status,t.finished_at,m.manifest,m.integrity_hash,t.model,t.agent
    FROM terminal t JOIN LATERAL (
      SELECT m.* FROM context_run_manifests m WHERE m.queue=t.queue AND m.run_id=t.id AND m.card_id=$1 AND m.actor_id=$2
        AND m.project_id=$3 AND m.workspace_id=$4 AND m.card_revision=t.card_revision AND m.runtime_id=$7 AND m.created_at<=$6
        AND m.manifest #>> '{configuration,collaborationAgent,strategy}' IS DISTINCT FROM 'registered_review'
      ORDER BY m.turn DESC LIMIT 1
    ) m ON true
    WHERE t.id::text<>$8 ORDER BY t.finished_at DESC,t.id DESC LIMIT $9`,[scope.cardId,scope.actorId,scope.projectId,scope.workspaceId,scope.cardRevision,selection.cutoff,scope.runtimeId,scope.runId,memoryLimit]);
  const sources:ContextSource[]=[];
  const blocks:ContextCompileBlock[]=[];
  for(const row of rows){
    try{assertContextManifestIntegrity(row.manifest)}catch{continue;}
    const previous=row.manifest.identity;
    if(row.integrity_hash!==row.manifest.integrityHash||previous.queue!==row.queue||previous.runId!==row.run_id||previous.runId===scope.runId||previous.cardId!==scope.cardId||previous.actorId!==scope.actorId||previous.projectId!==scope.projectId||previous.workspaceId!==scope.workspaceId||previous.runtimeId!==scope.runtimeId||!previous.cardRevision||previous.cardRevision>=scope.cardRevision||!terminalStatuses.has(row.status))continue;
    const configuration=row.manifest.configuration;
    const principal=configuration.principalAgent as {agentId?:unknown}|undefined;
    const record={queue:row.queue,runId:row.run_id,manifestId:row.id,manifestHash:row.integrity_hash,cardRevision:previous.cardRevision,status:row.status,executor:identifier(previous.executor),model:identifier(row.model),agent:identifier(row.agent??principal?.agentId),effort:identifier(configuration.effort)};
    const id=`memory:${row.queue}:${row.run_id}`;
    sources.push({schemaVersion:1,id,type:'operational_memory',origin:'terminal_execution_manifest',resourceId:row.id,ownerId:scope.actorId,scope:{runtimeId:scope.runtimeId,projectId:scope.projectId,workspaceId:scope.workspaceId,actorId:scope.actorId},version:String(previous.cardRevision),contentHash:hashContextValue(record),availability:'available',required:false,selectionReason:'bounded_actor_card_revision_history',dependencies:[],trust:'historical',provenance:{manifestHash:row.integrity_hash,runId:row.run_id}});
    blocks.push({id,section:'history',sourceIds:[id],text:JSON.stringify(record),required:false,priority:'historical',kind:'structured'});
  }
  return {sources,blocks,metadata:{...selection,selectedCount:sources.length,candidateCount:rows.length,limit:memoryLimit}};
}
