import {assertContextManifestIntegrity,canonicalContextJson,hashContextValue,type ContextSource,type StoredContextManifest} from '../execution/context-manifest';
import {DiscoveryJournalError,DiscoveryJournalStoreError,discoveryProposalHash,isDiscoveryReference,type DiscoveryBinding,type DiscoveryEvidenceRecord,type DiscoveryJournalStore,type DiscoveryCapturePolicyPort,type DiscoveryProposalEnvelope,type DiscoveryCaptureAuthority,type DiscoveryCaptureReceipt} from '../execution/discovery-journal-contract';

function fail(code:string):never{throw new DiscoveryJournalError(code)}
/** No filesystem/DB/provider access here. Callbacks are supplied by the host and
 * repository binding checks remain independent. Never register this as MCP. */
export class DiscoveryCapture{
 constructor(private readonly store:DiscoveryJournalStore,private readonly policy:DiscoveryCapturePolicyPort){}
 async capture(authority:DiscoveryCaptureAuthority,artifact:{id:string;value:unknown}):Promise<DiscoveryCaptureReceipt>{
  const receipt=(state:DiscoveryCaptureReceipt['state'],proposalCount=0,code?:string):DiscoveryCaptureReceipt=>({schemaVersion:1,state,proposalCount,...(code?{code}:{}),artifactAvailability:'host_observed_not_durable',semanticApproval:false});
  const signal=authority.signal,record=JSON.parse(canonicalContextJson(authority.record)) as StoredContextManifest;
  if(!record.manifest.configuration.discoveryJournal)return receipt('disabled');
  const alive=()=>{if(signal.aborted)fail('discovery_cancelled')};
  try{
   alive();assertContextManifestIntegrity(record.manifest);const policy=this.policy.policyForRecord(record);if(!policy)fail('discovery_host_policy_changed');
   const i=record.manifest.identity;if(i.runtimeId!==authority.runtimeId||i.queue!==record.queue||i.runId!==record.runId||!Number.isSafeInteger(i.cardRevision)||Number(i.cardRevision)<1)fail('discovery_binding_invalid');
   if(!isDiscoveryReference(artifact.id))fail('discovery_artifact_invalid');
   const envelope=this.policy.validateEnvelope(artifact.value);if(!envelope.proposals.length)return receipt('empty');
   const artifactHash=hashContextValue(envelope);
   if(!this.policy.ingestionReviewed(i.projectId,artifactHash))fail('discovery_ingestion_review_required');
   await authority.authorize();alive();
   const sources=new Map(record.manifest.sources.map(source=>[source.id,source]));
   const observations=new Map<string,Promise<ContextSource|null>>();
   const evidence=async(e:DiscoveryProposalEnvelope['proposals'][number]['evidence'][number]):Promise<DiscoveryEvidenceRecord>=>{
    if(e.kind==='declared_reference')return {...e,hash:null,version:null,state:'unverified'};
    if(e.kind==='artifact')return {...e,hash:e.reference===artifact.id?artifactHash:null,version:'1',state:e.reference===artifact.id?'historical_reference':'unavailable'};
    const source=sources.get(e.reference);
    if(!source)return {...e,hash:null,version:null,state:'unavailable'};
    const scope=source.scope;if(scope.runtimeId!==i.runtimeId||scope.projectId!==i.projectId||scope.workspaceId!==i.workspaceId||scope.actorId!==i.actorId||source.ownerId!==i.actorId)fail('discovery_evidence_scope');
    // All references to a source in this capture share one observation. A new
    // capture reauthorizes and observes again, even when the envelope repeats.
    let observation=observations.get(source.id);
    if(!observation){
      observation=Promise.resolve().then(()=>authority.observe(source)).then(value=>value?JSON.parse(canonicalContextJson(value)) as ContextSource:null).catch(()=>null);
      observations.set(source.id,observation);
    }
    const observed=await observation;alive();
    const sameIdentity=(a:ContextSource,b:ContextSource)=>{const omitObservation=(source:ContextSource)=>Object.fromEntries(Object.entries(source).filter(([key])=>key!=='observedAt'));return canonicalContextJson(omitObservation(a))===canonicalContextJson(omitObservation(b))};
    const matching=observed&&source.availability==='available'&&observed.availability==='available'&&typeof source.contentHash==='string'&&/^[0-9a-f]{64}$/.test(source.contentHash)&&sameIdentity(source,observed);
    return {...e,hash:source.contentHash,version:source.version,state:!observed||observed.availability!=='available'?'unavailable':!source.contentHash?'unverified':matching?'verified':'changed'};
   };
   const proposals=[];for(const p of envelope.proposals){const row={category:p.category,statement:p.statement,evidence:await Promise.all(p.evidence.map(evidence))};proposals.push({...row,proposalHash:discoveryProposalHash(row)})}
   await authority.authorize();alive();if(!this.policy.policyForRecord(record))fail('discovery_host_policy_changed');if(!this.policy.ingestionReviewed(i.projectId,artifactHash))fail('discovery_ingestion_review_required');
   const binding:DiscoveryBinding={runtimeId:i.runtimeId,projectId:i.projectId,workspaceId:i.workspaceId,actorId:i.actorId,cardId:i.cardId,cardRevision:i.cardRevision!,queue:record.queue,runId:record.runId,turn:record.turn,manifestId:record.id,contextFingerprint:record.manifest.fingerprint,workerId:authority.workerId};
   const submissionKey=hashContextValue({queue:record.queue,runId:record.runId,turn:record.turn,manifestId:record.id,artifactId:artifact.id,schemaVersion:1});
   const result=await this.store.capture(binding,{submissionKey,artifactId:artifact.id,artifactHash,origin:'structured_output',executor:i.executor,policy,proposals});
   return receipt(result.status,result.records.length);
  }catch(error){const conflict=error instanceof DiscoveryJournalStoreError&&error.code==='discovery_idempotency_conflict';const code=error instanceof DiscoveryJournalError||conflict?error.code:'discovery_capture_pending';return receipt(error instanceof DiscoveryJournalError||conflict?'rejected':'pending',0,code)}
 }
}
