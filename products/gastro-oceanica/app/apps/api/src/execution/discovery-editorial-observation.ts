import {assertContextManifestIntegrity,canonicalContextJson,contextQueryRows,ContextManifestRepository,hashContextValue,type ContextQueryClient,type ContextSource} from './context-manifest';
import {discoveryProposalHash,type DiscoveryProposalRecord} from './discovery-journal-repository';
import type {ProjectRegistry} from './project-registry';
import type {EditorialSourceScope} from './discovery-review-sources';
import type {EvidenceObservation} from './discovery-editorial-authority';

/** Evidence evaluator for proposals captured by a real execution. The host
 * authorizes the captured source owner and current scope on the caller's
 * transaction; reobserved bodies remain inside ProjectRegistry. */
export async function observeDiscoveryEvidence(
 db:ContextQueryClient,scope:EditorialSourceScope,projects:ProjectRegistry,validUntil:string,
 authorizeSourceOwner:(db:ContextQueryClient,owner:{actorId:string;cardId:string;workspaceId:string|null;projectId:string})=>Promise<void>,
):Promise<EvidenceObservation>{
 const result=(presence:EvidenceObservation['presence'],compatibility:EvidenceObservation['compatibility'],proof:unknown):EvidenceObservation=>
  ({presence,compatibility,validUntil,proofHash:hashContextValue(proof)});
 if(!['card_runs','card_ai_runs'].includes(scope.queue))return result('unknown','unavailable',scope);
 const row=contextQueryRows(await db.query(`SELECT e.proposal,e.proposal_hash,h.runtime_id,h.project_id,h.workspace_id,h.actor_id,h.card_id,
  h.card_revision,h.run_id,h.turn,h.manifest_id,h.context_fingerprint,c.card_revision AS current_revision,r.status
  FROM discovery_journal_entries e JOIN discovery_journal_captures h ON h.id=e.capture_id
  JOIN cards c ON c.id=h.card_id JOIN ${scope.queue} r ON r.id=h.run_id
  WHERE e.id=$1 AND h.queue=$2 AND h.runtime_id=$3 AND h.project_id=$4
    AND r.card_id=h.card_id AND r.project_id=h.project_id AND r.user_id=h.actor_id AND r.card_revision=h.card_revision
  FOR SHARE OF c,r`,[scope.discoveryId,scope.queue,scope.runtimeId,scope.projectId]))[0];
 if(!row)return result('missing','unavailable',scope);
 const binding={actorId:String(row.actor_id),cardId:String(row.card_id),workspaceId:row.workspace_id===null?null:String(row.workspace_id),projectId:String(row.project_id)};
 await authorizeSourceOwner(db,binding);
 const observation={...scope,...binding,cardRevision:Number(row.card_revision),currentRevision:Number(row.current_revision),runId:String(row.run_id),runStatus:row.status,manifestId:String(row.manifest_id),fingerprint:row.context_fingerprint,proposalHash:row.proposal_hash};
 if(observation.currentRevision!==observation.cardRevision||observation.runStatus!=='success')return result('present','incompatible',observation);
 const record=await new ContextManifestRepository(db).get(observation.manifestId);
 if(!record)return result('missing','unavailable',observation);
 assertContextManifestIntegrity(record.manifest);
 const identity=record.manifest.identity;
 if(record.manifest.fingerprint!==observation.fingerprint||record.queue!==scope.queue||record.runId!==observation.runId||record.turn!==Number(row.turn)||
  identity.runtimeId!==scope.runtimeId||identity.projectId!==scope.projectId||identity.workspaceId!==binding.workspaceId||identity.actorId!==binding.actorId||
  identity.cardId!==binding.cardId||identity.cardRevision!==observation.cardRevision)
  return result('present','incompatible',observation);
 const proposal=row.proposal as DiscoveryProposalRecord;
 if(proposal.proposalHash!==observation.proposalHash||discoveryProposalHash(proposal)!==observation.proposalHash)return result('present','incompatible',observation);
 const captured=new Map(record.manifest.sources.map(source=>[source.id,source]));
 const selected=new Map<string,ContextSource>();
 for(const evidence of proposal.evidence){
  if(evidence.kind!=='manifest_source'||evidence.state!=='verified')continue;
  const source=captured.get(evidence.reference);
  if(source&&['project_file','project_document'].includes(source.origin)&&source.contentHash===evidence.hash&&source.version===evidence.version)selected.set(source.id,source);
 }
 if(!selected.size)return result('present','unassessed',observation);
 const semantic=(source:ContextSource)=>Object.fromEntries(Object.entries(source).filter(([key])=>key!=='observedAt'));
 let current:ContextSource[];
 try{
  const project=await projects.get(binding.projectId,binding.actorId);
  current=await projects.revalidateSelection(project,binding.actorId,[...selected.values()],{workspaceId:binding.workspaceId});
 }catch{
  return result('present','unavailable',observation);
 }
 await authorizeSourceOwner(db,binding);
 const proof={...observation,sources:current.map(semantic),evidence:proposal.evidence};
 if(current.length!==selected.size||current.some(source=>source.availability!=='available'))return result('present','unavailable',proof);
 if(current.some(source=>canonicalContextJson(semantic(source))!==canonicalContextJson(semantic(selected.get(source.id)!))))return result('present','incompatible',proof);
 const fullyVerified=proposal.evidence.every(e=>e.kind==='manifest_source'&&e.state==='verified'&&selected.has(e.reference)&&selected.get(e.reference)?.contentHash===e.hash&&selected.get(e.reference)?.version===e.version);
 return result('present',fullyVerified?'compatible':'partially_compatible',proof);
}
