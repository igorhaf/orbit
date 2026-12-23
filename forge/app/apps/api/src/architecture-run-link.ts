import {HttpException} from '@nestjs/common';
import type {Db} from './db';
import type {AccessService} from './access/access';
import {callWorkspaceGateway,resolveForgeRunActor} from './execution/forge-run-service-client';
import {verifiedRunOutput} from './execution/workspace-run-repository';

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha=/^[a-f0-9]{64}$/;
const isUuid=(value:unknown):value is string=>typeof value==='string'&&uuid.test(value);
export type ArchitectureRunBinding={schemaVersion:1;runtimeId:'prod';runId:string;cardId:string;projectId:string;cardRevision:number;developmentFacetRevision:number;contextManifestId:string;contextManifestHash:string;dispatchDigest:string;action:string;executor:string;createdAt:string;finishedAt:string;status:'success';fileScopeEvidenceHash:string|null};
type BindingRow={source_run_id:string;source_card_id:string;source_project_id:string;card_revision:number;context_manifest_id:string;context_manifest_hash:string;dispatch_digest:string;facet_revision:number;action:string;executor:string;created_at:Date;finished_at:Date;output:unknown};

/** A reviewed knowledge record can only bind to a terminal, successful run owned by the authenticated actor. */
export async function resolveArchitectureRunBinding(db:Pick<Db,'one'>,actorId:string,runId:unknown):Promise<ArchitectureRunBinding>{
  if(!isUuid(runId))throw new HttpException('Identificador de execução inválido.',400);
  const row=await db.one<BindingRow>(`SELECT source_run_id,source_card_id,source_project_id,card_revision,context_manifest_id,context_manifest_hash,dispatch_digest,
    (input->>'developmentFacetRevision')::int AS facet_revision,input->>'action' AS action,COALESCE(input->>'executor','codex') AS executor,created_at,finished_at,output
    FROM workspace_codex_runs WHERE source_run_id=$1 AND actor_id=$2 AND status='success' AND finished_at IS NOT NULL`,[runId,actorId]);
  if(!row)throw new HttpException('Execução concluída indisponível para este ator.',404);
  if(![row.source_run_id,row.source_card_id,row.source_project_id,row.context_manifest_id].every(isUuid)||!Number.isSafeInteger(row.card_revision)||row.card_revision<1||!Number.isSafeInteger(row.facet_revision)||row.facet_revision<1||![row.context_manifest_hash,row.dispatch_digest].every(item=>sha.test(item))||!(row.executor==='plugin'?row.action==='execute':row.executor==='codex'&&['implement-feature','analyze','review-code'].includes(row.action)))throw new HttpException('Recibo de execução incompleto.',409);
  const output=verifiedRunOutput(row.output) as Record<string,unknown>|null;
  if(!output||typeof output!=='object'||Array.isArray(output))throw new HttpException('Resultado da execução indisponível.',409);
  const evidence=output.fileScopeEvidence as Record<string,unknown>|undefined;
  const fileScopeEvidenceHash=typeof output.fileScopeEvidenceHash==='string'&&sha.test(output.fileScopeEvidenceHash)&&evidence?.reason!=='integrity_unverified'?output.fileScopeEvidenceHash:null;
  return {schemaVersion:1,runtimeId:'prod',runId:row.source_run_id,cardId:row.source_card_id,projectId:row.source_project_id,cardRevision:row.card_revision,developmentFacetRevision:row.facet_revision,contextManifestId:row.context_manifest_id,contextManifestHash:row.context_manifest_hash,dispatchDigest:row.dispatch_digest,action:row.action,executor:row.executor,createdAt:new Date(row.created_at).toISOString(),finishedAt:new Date(row.finished_at).toISOString(),status:'success',fileScopeEvidenceHash};
}
async function authorize(access:Pick<AccessService,'accountByEmail'|'require'>,payload:Record<string,unknown>,keys:readonly string[]){
  if(Object.keys(payload).some(key=>!keys.includes(key))||typeof payload.actorEmail!=='string'||!isUuid(payload.runId))throw new HttpException('Solicitação de vínculo inválida.',400);
  const actor=await access.accountByEmail(payload.actorEmail);await access.require(actor.id,'environments.manage');return {actorId:actor.id,email:payload.actorEmail};
}
type WorkspaceAuthority=(payload:Record<string,unknown>)=>Promise<Record<string,unknown>>;
async function authorizedBinding(db:Db,actor:{actorId:string;email:string},runId:unknown,authority:WorkspaceAuthority){
 const owner=await authority({operation:'architecture_run_owner',actorEmail:actor.email,runId});
 if(owner.status!=='available'||!isUuid(owner.actorId)||owner.runId!==runId||await resolveForgeRunActor(db,owner.actorId,actor.email)!==actor.actorId)throw new HttpException('Identidade verificada da execução divergente.',403);
 const binding=await resolveArchitectureRunBinding(db,owner.actorId,runId);
 for(const key of ['cardId','projectId','cardRevision','dispatchDigest','contextManifestId','contextManifestHash'] as const)if(owner[key]!==binding[key])throw new HttpException('Recibos Workspace e Forge divergentes.',409);
 return binding;
}
export async function architectureRunBinding(db:Db,access:Pick<AccessService,'accountByEmail'|'require'>,payload:Record<string,unknown>,authority:WorkspaceAuthority=callWorkspaceGateway){
 const actor=await authorize(access,payload,['operation','actorEmail','runId']);
 return {status:'available',binding:await authorizedBinding(db,actor,payload.runId,authority)};
}

/** Preserve original observations; association has its own audited receipt. Each original event has at most one run. */
export async function linkArchitectureRun(db:Db,access:Pick<AccessService,'accountByEmail'|'require'>,payload:Record<string,unknown>,authority:WorkspaceAuthority=callWorkspaceGateway){
  const actor=await authorize(access,payload,['operation','actorEmail','runId','eventIds']),actorId=actor.actorId;
  if(!Array.isArray(payload.eventIds)||!payload.eventIds.length||payload.eventIds.length>32||!payload.eventIds.every(isUuid)||new Set(payload.eventIds.map(id=>id.toLowerCase())).size!==payload.eventIds.length)throw new HttpException('Identificadores de observações inválidos.',400);
  const binding=await authorizedBinding(db,actor,payload.runId,authority),ids=payload.eventIds.map(id=>id.toLowerCase()).sort();
  const client=await db.pool.connect();const links:Array<{eventId:string;observedAt:string;relation:'before'|'during'|'after';replayed:boolean}>=[];
  try{
    await client.query('BEGIN');
    for(const eventId of ids){
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['architecture-run-link:'+eventId]);
      const originals=(await client.query<{created_at:Date}>(`SELECT created_at FROM delivery_audit WHERE event IN ('architecture.observation','dsr.reconcile') AND actor_id=$1 AND lower(details->>'eventId')=$2`,[actorId,eventId])).rows;
      if(originals.length!==1)throw new HttpException('Observação original indisponível para este ator.',404);
      const prior=(await client.query<{same:boolean}>(`SELECT actor_id=$1::uuid AND details->'binding'=$2::jsonb AS same FROM delivery_audit WHERE event='architecture.run_link' AND details->>'eventId'=$3`,[actorId,JSON.stringify(binding),eventId])).rows;
      if(prior.length>1||prior.length===1&&!prior[0].same)throw new HttpException('Observação já vinculada a outra execução.',409);
      const observedAt=new Date(originals[0].created_at).toISOString(),relation=observedAt<binding.createdAt?'before':observedAt<=binding.finishedAt?'during':'after';
      if(!prior.length)await client.query("INSERT INTO delivery_audit(actor_id,event,details) VALUES($1,'architecture.run_link',$2::jsonb)",[actorId,JSON.stringify({schemaVersion:1,eventId,binding,observedAt,relation})]);
      links.push({eventId,observedAt,relation,replayed:!!prior.length});
    }
    await client.query('COMMIT');return {status:'linked',binding,links};
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

/** The actual audit event timestamp remains the observation time; links supply only authority-derived identities. */
export const linkedObservationJoin=`LEFT JOIN (SELECT DISTINCT ON (l.actor_id,l.details->>'eventId') l.actor_id,l.details->>'eventId' AS event_id,l.details->'binding' AS binding FROM delivery_audit l WHERE l.event='architecture.run_link' ORDER BY l.actor_id,l.details->>'eventId',l.id) AS link ON link.event_id=lower(delivery_audit.details->>'eventId') AND link.actor_id=delivery_audit.actor_id`;
export const linkedObservationColumns=`CASE WHEN link.binding->>'cardId' ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN (link.binding->>'cardId')::uuid END,CASE WHEN link.binding->>'runId' ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN (link.binding->>'runId')::uuid END,CASE WHEN link.binding->>'projectId' ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN (link.binding->>'projectId')::uuid END,CASE WHEN link.binding->>'cardRevision' ~ '^[0-9]{1,10}$' THEN (link.binding->>'cardRevision')::bigint END`;
