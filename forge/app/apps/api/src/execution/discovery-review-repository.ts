import type {DiscoveryReviewOrigin} from './discovery-review';
import {EditorialSourceError,editorialApprovalStillApplicable,type ResolvedEditorialConditions,type EditorialSourceReference} from './discovery-review-sources';
import {canonicalContextJson,hashContextValue,contextQueryRows,type ContextQueryResultClient,type ContextQueryRow} from './context-manifest';
import {DiscoveryReviewError,initialDiscoveryReview,resolveDiscoveryReviewRetry,discoveryPublicationEligibility,type DiscoveryReviewCommand,type DiscoveryReviewDecision,type DiscoveryReviewSnapshot,type DiscoveryReviewPolicy,type DiscoveryEvidenceCompatibility} from './discovery-review';

export type DiscoveryReviewConnection=ContextQueryResultClient&{release:()=>void};
export type DiscoveryReviewPool={connect:()=>Promise<DiscoveryReviewConnection>};
export type {DiscoveryReviewOrigin} from './discovery-review';
/** Host-supplied assessment only. Historical Journal evidence is not a positive assessment.
 * This callback and all repository methods confer no authentication/authorization. */
export type DiscoveryReviewEvidenceResolver=(origin:DiscoveryReviewOrigin,db:ContextQueryResultClient)=>Promise<DiscoveryEvidenceCompatibility>;
/** Must lock/version-check the actual authorization records through this transaction.
 * A preflight-only callback does not satisfy this contract. Errors must be safe store errors. */
export type DiscoveryReviewTransactionGuard=(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin,operation:'read'|'decide'|'publish',command?:DiscoveryReviewCommand)=>Promise<void>;
export type PersistedDiscoveryReview={decision:DiscoveryReviewDecision;state:DiscoveryReviewSnapshot['state'];evidenceCompatibility:DiscoveryEvidenceCompatibility;policy:DiscoveryReviewPolicy}
export type DiscoveryPublicationRecord={
 schemaVersion:1;discoveryId:string;reviewRevision:number;decisionHash:string;proposalHash:string;
 runtimeId:string;projectId:string;workspaceId:string|null;actorId:string;cardId:string;cardRevision:number;
 queue:DiscoveryReviewOrigin['queue'];runId:string;turn:number;manifestId:string;artifactHash:string;
 category:string;statement:string;policyReference:EditorialSourceReference;evidenceReference:EditorialSourceReference;
 publishedBy:string;publishedAt:string;
};
export type DiscoveryPublication={record:DiscoveryPublicationRecord;contentHash:string};
export type DiscoveryPublicationGuard=(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin)=>Promise<void>;
;
const rows=async(db:ContextQueryResultClient,sql:string,p:unknown[]=[]):Promise<ContextQueryRow[]>=>contextQueryRows(await db.query(sql,p));
export class DiscoveryReviewStoreError extends Error{constructor(readonly code:string){super(code);this.name='DiscoveryReviewStoreError'}}
/** Uses a dedicated connection, never BEGIN/COMMIT through a multiplexed query client. */
export class DiscoveryReviewRepository{
 constructor(private readonly pool:DiscoveryReviewPool,private readonly resolveEvidence?:DiscoveryReviewEvidenceResolver,private readonly authorize?:DiscoveryReviewTransactionGuard,private readonly conditions?:(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin)=>Promise<ResolvedEditorialConditions>,private readonly assertLocalScopeBeforeCommit?:()=>undefined,private readonly publicationGuard?:DiscoveryPublicationGuard){}
 private async transaction<T>(fn:(db:ContextQueryResultClient)=>Promise<T>):Promise<T>{
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
   const result=await fn(db);
   // Do not await between the local provider assertion and dispatching COMMIT.
   this.assertLocalScopeBeforeCommit?.();
   await db.query('COMMIT');
   return result;
  }
  catch(e){await db.query('ROLLBACK');if(e instanceof DiscoveryReviewError||e instanceof DiscoveryReviewStoreError||e instanceof EditorialSourceError)throw e;const code=(e as {code?:string}).code;throw new DiscoveryReviewStoreError(code==='PDR01'?'review_conflict':code==='23505'?'review_idempotency_conflict':'review_persistence_failed')}
  finally{db.release()}
 }
 private async lock(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin){
  if(!/^[0-9a-f-]{36}$/i.test(origin.discoveryId)||!['card_runs','card_ai_runs'].includes(origin.queue))throw new DiscoveryReviewStoreError('review_origin_invalid');
  // Same lock protocol as the SQL insert guard; serialize before any history read.
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended('discovery-review:'||$1,0))",[origin.discoveryId.toLowerCase()]);
  const found=await rows(db,'SELECT e.id FROM discovery_journal_entries e JOIN discovery_journal_captures c ON c.id=e.capture_id WHERE e.id=$1 AND c.queue=$2',[origin.discoveryId,origin.queue]);
  if(!found.length)throw new DiscoveryReviewStoreError('review_discovery_not_found');
 }
 private async historyIn(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin):Promise<PersistedDiscoveryReview[]>{
  return (await rows(db,'SELECT decision,state,evidence_compatibility,policy FROM discovery_review_decisions WHERE discovery_id=$1 AND queue=$2 ORDER BY review_revision',[origin.discoveryId,origin.queue])).map(r=>({decision:r.decision as DiscoveryReviewDecision,state:r.state as PersistedDiscoveryReview['state'],evidenceCompatibility:r.evidence_compatibility as DiscoveryEvidenceCompatibility,policy:r.policy as DiscoveryReviewPolicy}));
 }
 private async snapshot(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin,history:PersistedDiscoveryReview[],policy:DiscoveryReviewPolicy,resolution?:ResolvedEditorialConditions):Promise<DiscoveryReviewSnapshot>{
  const evidenceCompatibility=resolution?resolution.evidenceCompatibility:this.resolveEvidence?await this.resolveEvidence(origin,db):'unassessed';
  const initial=initialDiscoveryReview({id:origin.discoveryId,state:'proposed',evidence:[]},evidenceCompatibility),last=history.at(-1);
  const snapshot:DiscoveryReviewSnapshot=last?{...initial,state:last.state,reviewRevision:last.decision.cas.nextRevision,lastDecisionHash:last.decision.requestHash,stateChangedAt:last.decision.recordedAt,requestedInformation:last.state==='needs_information'?last.decision.informationRequest:null}:initial;
  snapshot.publicationEligibility=discoveryPublicationEligibility(snapshot,policy);
  if(resolution&&last&&!editorialApprovalStillApplicable(last.policy,resolution.policy,last.decision.expectedReviewRevision))snapshot.publicationEligibility='ineligible';
  return snapshot;
 }
 async record(origin:DiscoveryReviewOrigin,command:DiscoveryReviewCommand,policy:DiscoveryReviewPolicy|null){
  // Detach caller-owned inputs before awaiting locks/resolvers.
  const [o,c,p]=JSON.parse(canonicalContextJson([origin,command,policy])) as [DiscoveryReviewOrigin,DiscoveryReviewCommand,DiscoveryReviewPolicy|null];
  return this.transaction(async db=>{
   o.discoveryId=o.discoveryId.toLowerCase();
   await this.lock(db,o);await this.authorize?.(db,o,'decide',c);
   const resolution=await this.conditions?.(db,o),effectivePolicy=resolution?.policy??p;
   if(!effectivePolicy)throw new EditorialSourceError('review_policy_unavailable');
   const history=await this.historyIn(db,o);
   const snapshot=await this.snapshot(db,o,history,effectivePolicy,resolution);
   const previous=history.find(r=>r.decision.idempotencyKey===c.idempotencyKey)?.decision??null;
   const result=resolveDiscoveryReviewRetry(snapshot,c,previous,effectivePolicy);
   await this.authorize?.(db,o,'decide',c);
   await resolution?.revalidate();
   if(!result.duplicate)await db.query('INSERT INTO discovery_review_decisions(discovery_id,queue,review_revision,expected_revision,state,action,idempotency_key,request_hash,command,decision,evidence_compatibility,policy) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12::jsonb)',[o.discoveryId,o.queue,result.snapshot.reviewRevision,c.expectedReviewRevision,result.snapshot.state,c.action,c.idempotencyKey,result.decision.requestHash,canonicalContextJson({...c,informationRequest:c.informationRequest??null}),canonicalContextJson(result.decision),snapshot.evidenceCompatibility,canonicalContextJson(effectivePolicy)]);
   await resolution?.revalidate();
   return result;
  });
 }
 async current(origin:DiscoveryReviewOrigin,policy:DiscoveryReviewPolicy|null){return this.transaction(async db=>{
  await this.lock(db,origin);await this.authorize?.(db,origin,'read');
  const resolution=await this.conditions?.(db,origin),effectivePolicy=resolution?.policy??policy;
  if(!effectivePolicy)throw new EditorialSourceError('review_policy_unavailable');
  const snapshot=await this.snapshot(db,origin,await this.historyIn(db,origin),effectivePolicy,resolution);
  await resolution?.revalidate();return snapshot;
 })}
 private async publicationIn(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin,revision?:number):Promise<DiscoveryPublication[]>{
  const result=await rows(db,'SELECT record,content_hash FROM discovery_review_publications WHERE discovery_id=$1 AND ($2::bigint IS NULL OR review_revision=$2) ORDER BY review_revision',[origin.discoveryId,revision??null]);
  return result.map(row=>{
   const record=row.record as DiscoveryPublicationRecord,contentHash=String(row.content_hash);
   if(hashContextValue(record)!==contentHash||record.discoveryId!==origin.discoveryId||record.queue!==origin.queue)
    throw new DiscoveryReviewStoreError('review_publication_integrity_invalid');
   return {record,contentHash};
  });
 }
 private async currentApproval(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin){
  if(!this.conditions||!this.publicationGuard)throw new EditorialSourceError('review_publication_authority_unavailable');
  await this.publicationGuard(db,origin);
  const reservation=await this.conditions(db,origin),history=await this.historyIn(db,origin);
  const snapshot=await this.snapshot(db,origin,history,reservation.policy,reservation);
  return {reservation,snapshot};
 }
 /** Explicit promotion of an eligible independent review. The immutable receipt
  * is never treated as current solely because it was once published. */
 async publish(origin:DiscoveryReviewOrigin,actorId:string,expectedRevision:number):Promise<DiscoveryPublication>{
  if(!this.authorize||!this.publicationGuard||!this.conditions)throw new EditorialSourceError('review_publication_authority_unavailable');
  if(typeof actorId!=='string'||!actorId.trim()||Buffer.byteLength(actorId)>160||!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw new DiscoveryReviewStoreError('review_request_invalid');
  return this.transaction(async db=>{
   await this.lock(db,origin);
   await this.authorize!(db,origin,'publish');
   const {reservation,snapshot}=await this.currentApproval(db,origin);
   if(snapshot.reviewRevision!==expectedRevision)throw new DiscoveryReviewStoreError('review_conflict');
   if(snapshot.publicationEligibility!=='eligible'||!snapshot.lastDecisionHash)throw new EditorialSourceError('review_publication_ineligible');
   const prior=(await this.publicationIn(db,origin,expectedRevision))[0];
   if(prior){
    await reservation.revalidate();await this.publicationGuard!(db,origin);
    return prior;
   }
   const capture=(await rows(db,`SELECT e.proposal_hash,e.category,e.proposal,h.runtime_id,h.project_id,h.workspace_id,h.actor_id,h.card_id,h.card_revision,h.queue,h.run_id,h.turn,h.manifest_id,h.submission,clock_timestamp() AS published_at
    FROM discovery_journal_entries e JOIN discovery_journal_captures h ON h.id=e.capture_id WHERE e.id=$1 AND h.queue=$2`,[origin.discoveryId,origin.queue]))[0];
   if(!capture)throw new DiscoveryReviewStoreError('review_discovery_not_found');
   const proposal=capture.proposal as {statement:string},submission=capture.submission as {artifactHash:string};
   const time=capture.published_at;
   const record:DiscoveryPublicationRecord={
    schemaVersion:1,discoveryId:origin.discoveryId,reviewRevision:expectedRevision,decisionHash:snapshot.lastDecisionHash,
    proposalHash:String(capture.proposal_hash),runtimeId:String(capture.runtime_id),projectId:String(capture.project_id),
    workspaceId:capture.workspace_id===null?null:String(capture.workspace_id),actorId:String(capture.actor_id),cardId:String(capture.card_id),
    cardRevision:Number(capture.card_revision),queue:origin.queue,runId:String(capture.run_id),turn:Number(capture.turn),
    manifestId:String(capture.manifest_id),artifactHash:submission.artifactHash,category:String(capture.category),statement:proposal.statement,
    policyReference:reservation.policy.editorialProvenance.policy.reference,evidenceReference:reservation.policy.editorialProvenance.evidence.reference,
    publishedBy:actorId,publishedAt:(time instanceof Date?time:new Date(String(time))).toISOString(),
   };
   const contentHash=hashContextValue(record);
   await this.authorize!(db,origin,'publish');
   await reservation.revalidate();await this.publicationGuard!(db,origin);
   await db.query('INSERT INTO discovery_review_publications(discovery_id,review_revision,content_hash,record) VALUES($1,$2,$3,$4::jsonb)',[origin.discoveryId,expectedRevision,contentHash,canonicalContextJson(record)]);
   await reservation.revalidate();await this.publicationGuard!(db,origin);
   return {record,contentHash};
  });
 }
 async currentPublication(origin:DiscoveryReviewOrigin):Promise<DiscoveryPublication|null>{
  if(!this.authorize||!this.publicationGuard||!this.conditions)throw new EditorialSourceError('review_publication_authority_unavailable');
  return this.transaction(async db=>{
   await this.lock(db,origin);await this.authorize!(db,origin,'read');
   // Historical receipts remain available by the separate authorized history operation.
   try{
    const {reservation,snapshot}=await this.currentApproval(db,origin);
    if(snapshot.publicationEligibility!=='eligible')return null;
    const publication=(await this.publicationIn(db,origin,snapshot.reviewRevision))[0]??null;
    await reservation.revalidate();await this.publicationGuard!(db,origin);
    return publication;
   }catch(error){if(error instanceof EditorialSourceError)return null;throw error;}
  });
 }
 async publicationHistory(origin:DiscoveryReviewOrigin){
  if(!this.authorize||!this.publicationGuard)throw new EditorialSourceError('review_publication_authority_unavailable');
  return this.transaction(async db=>{
   await this.lock(db,origin);await this.authorize!(db,origin,'read');
   await this.publicationGuard!(db,origin);return this.publicationIn(db,origin);
  });
 }
 async history(origin:DiscoveryReviewOrigin){return this.transaction(async db=>{await this.lock(db,origin);await this.authorize?.(db,origin,'read');return this.historyIn(db,origin)})}
}
