import {canonicalContextJson,hashContextValue,type ContextQueryClient} from './context-manifest';
import {validateDiscoveryReviewPolicy,type DiscoveryReviewPolicy} from './discovery-review';
import {editorialPolicyHash,EditorialSourceError,type EditorialPolicyRecord,type EditorialSourceReference,type EditorialSourceScope} from './discovery-review-sources';
import {type DiscoveryReviewPool} from './discovery-review-repository';
export const editorialPolicySourceId='orbit-editorial-policy-store/1';
export type PolicyCandidateInput={id:string;version:string;scope:EditorialSourceScope;policy:DiscoveryReviewPolicy;validFrom:string;validUntil:string;provenance:{origin:string;attributedActor:string;reference:string}};
export type PolicyGovernanceAction='content_validated'|'approved'|'activated'|'revoked';
export type PolicyCandidate={record:EditorialPolicyRecord;provenance:PolicyCandidateInput['provenance'];governance:'registered'|PolicyGovernanceAction;events:Array<{revision:number;action:PolicyGovernanceAction;attributedActor:string;reason:string;recordedAt:string}>};
/** The host derives the actual actor from authenticated authority and rechecks it
 * on the same connection as the governance event. */
export type EditorialPolicyGovernance={authorize:(db:ContextQueryClient,scope:EditorialSourceScope,action:PolicyGovernanceAction|'registered')=>Promise<string>};
function fail(code:string):never{throw new EditorialSourceError(code)}
const rows=async(db:ContextQueryClient,sql:string,p:unknown[]=[])=>{const r=await db.query(sql,p);return Array.isArray(r)?r:r.rows};
const logical=(v:string)=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:@/-]{0,159}$/.test(v)&&!v.includes('..');
const iso=(v:string)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export async function lockEditorialDiscovery(db:ContextQueryClient,scope:EditorialSourceScope){
 await db.query("SELECT pg_advisory_xact_lock(hashtextextended('discovery-review:'||$1,0))",[scope.discoveryId.toLowerCase()]);
}
/** Candidate and versioned policy persistence. Governance decisions require an
 * explicitly composed host authority; a candidate does not grant approval. */
export class DiscoveryEditorialPolicyStore{
 constructor(private readonly pool:DiscoveryReviewPool,private readonly authority?:EditorialPolicyGovernance){}
 private async transaction<T>(fn:(db:ContextQueryClient)=>Promise<T>):Promise<T>{
  const db=await this.pool.connect();try{await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');const r=await fn(db);await db.query('COMMIT');return r}
  catch(e){await db.query('ROLLBACK');if(e instanceof EditorialSourceError)throw e;throw new EditorialSourceError((e as {code?:string}).code==='23505'?'review_policy_version_conflict':'review_policy_store_failed')}
  finally{db.release()}
 }
 async register(input:PolicyCandidateInput):Promise<EditorialSourceReference>{
  const i=JSON.parse(canonicalContextJson(input)) as PolicyCandidateInput;
  if(!logical(i.id)||!logical(i.version)||!logical(i.provenance?.origin)||!logical(i.provenance?.reference)||typeof i.provenance?.attributedActor!=='string'||!i.provenance.attributedActor.trim()||Buffer.byteLength(i.provenance.attributedActor)>160||!iso(i.validFrom)||!iso(i.validUntil)||i.validFrom>=i.validUntil)fail('review_policy_candidate_invalid');
  // Shape validation only; registration and explicit validation event are distinct.
  validateDiscoveryReviewPolicy(i.policy);
  if(Object.keys(i.policy).some(k=>!['schemaVersion','minimumReviewRevision','requiredEvidenceCompatibility','allowIneligibleApproval'].includes(k)))fail('review_policy_candidate_invalid');
  const body={schemaVersion:1 as const,scope:i.scope,status:'unavailable' as const,validFrom:i.validFrom,validUntil:i.validUntil,policy:i.policy};
  const reference={sourceId:editorialPolicySourceId,id:i.id,version:i.version,hash:editorialPolicyHash(body)};
  await this.transaction(async db=>{
   await lockEditorialDiscovery(db,i.scope);
   if(this.authority&&await this.authority.authorize(db,i.scope,'registered')!==i.provenance.attributedActor)fail('review_policy_governance_forbidden');
   await db.query('INSERT INTO discovery_editorial_policy_versions(source_id,policy_id,version,content_hash,discovery_id,record,provenance) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)',[reference.sourceId,reference.id,reference.version,reference.hash,i.scope.discoveryId,canonicalContextJson({...body,reference}),canonicalContextJson(i.provenance)]);
   if(this.authority&&await this.authority.authorize(db,i.scope,'registered')!==i.provenance.attributedActor)fail('review_policy_governance_forbidden');
  });
  return reference;
 }
 /** Uses caller transaction. Full reference and exact scope required for every read. */
 async historical(db:ContextQueryClient,reference:EditorialSourceReference,scope:EditorialSourceScope,pin=false):Promise<PolicyCandidate|null>{
  const r=(await rows(db,`SELECT record,provenance FROM discovery_editorial_policy_versions WHERE source_id=$1 AND policy_id=$2 AND version=$3 AND content_hash=$4 ${pin?'FOR SHARE':''}`,[reference.sourceId,reference.id,reference.version,reference.hash]))[0];
  if(!r)return null;
  const {reference:ref,...body}=r.record as EditorialPolicyRecord;
  if(hashContextValue(ref)!==hashContextValue(reference)||editorialPolicyHash(body)!==reference.hash)fail('review_policy_integrity_invalid');
  if(hashContextValue(body.scope)!==hashContextValue(scope))fail('review_policy_scope_invalid');
  const events:PolicyCandidate['events']=(await rows(db,'SELECT revision,action,attributed_actor,reason,recorded_at FROM discovery_editorial_policy_events WHERE source_id=$1 AND policy_id=$2 AND version=$3 ORDER BY revision',[reference.sourceId,reference.id,reference.version])).map(e=>({
   revision:Number(e.revision),action:e.action as PolicyGovernanceAction,attributedActor:String(e.attributed_actor),reason:String(e.reason),
   recordedAt:(e.recorded_at instanceof Date?e.recorded_at:new Date(String(e.recorded_at))).toISOString(),
  }));
  return {record:r.record as EditorialPolicyRecord,provenance:r.provenance as PolicyCandidate['provenance'],governance:events.at(-1)?.action??'registered',events};
 }
 async event(reference:EditorialSourceReference,scope:EditorialSourceScope,action:'content_validated'|'revoked',attributedActor:string,reason:string){
  if(!['content_validated','revoked'].includes(action)||typeof attributedActor!=='string'||!attributedActor.trim()||Buffer.byteLength(attributedActor)>160||typeof reason!=='string'||!reason.trim()||Buffer.byteLength(reason)>2000)fail('review_policy_governance_invalid');
  return this.transaction(async db=>{
   // Shared discovery lock precedes the parent row lock for every event.
   await lockEditorialDiscovery(db,scope);
   if(this.authority&&await this.authority.authorize(db,scope,action)!==attributedActor)fail('review_policy_governance_forbidden');
   await db.query('SELECT version FROM discovery_editorial_policy_versions WHERE source_id=$1 AND policy_id=$2 AND version=$3 FOR UPDATE',[reference.sourceId,reference.id,reference.version]);
   const candidate=await this.historical(db,reference,scope);
   if(!candidate)fail('review_policy_not_found');
   if(candidate.governance==='revoked'||candidate.governance===action||action==='content_validated'&&candidate.governance!=='registered')fail('review_policy_governance_conflict');
   if(action==='content_validated')validateDiscoveryReviewPolicy(candidate.record.policy);
   await db.query('INSERT INTO discovery_editorial_policy_events(source_id,policy_id,version,revision,action,attributed_actor,reason) VALUES($1,$2,$3,$4,$5,$6,$7)',[reference.sourceId,reference.id,reference.version,candidate.events.length+1,action,attributedActor,reason]);
   if(this.authority&&await this.authority.authorize(db,scope,action)!==attributedActor)fail('review_policy_governance_forbidden');
  });
 }
 private activated(candidate:PolicyCandidate):EditorialPolicyRecord|null{
  if(!candidate.events.some(event=>event.action==='activated'))return null;
  const {reference,...body}=candidate.record;
  const active={...body,status:'active' as const};
  return {...active,reference:{...reference,hash:editorialPolicyHash(active)}};
 }
 /** Resolve the active envelope using immutable candidate and event history. */
 async current(db:ContextQueryClient,scope:EditorialSourceScope):Promise<EditorialPolicyRecord|null>{
  await lockEditorialDiscovery(db,scope);
  const active=await rows(db,`SELECT v.record FROM discovery_editorial_policy_versions v
   JOIN LATERAL (SELECT action FROM discovery_editorial_policy_events e
    WHERE e.source_id=v.source_id AND e.policy_id=v.policy_id AND e.version=v.version ORDER BY revision DESC LIMIT 1) latest ON true
   WHERE v.discovery_id=$1 AND latest.action='activated'
    AND clock_timestamp()>=(v.record->>'validFrom')::timestamptz
    AND clock_timestamp()<(v.record->>'validUntil')::timestamptz`,[scope.discoveryId]);
  if(active.length>1)fail('review_policy_activation_conflict');
  if(!active.length)return null;
  const candidate=await this.historical(db,(active[0].record as EditorialPolicyRecord).reference,scope,true);
  return candidate?this.activated(candidate):null;
 }
 async historicalActive(db:ContextQueryClient,reference:EditorialSourceReference,scope?:EditorialSourceScope):Promise<EditorialPolicyRecord|null>{
  const row=(await rows(db,'SELECT record FROM discovery_editorial_policy_versions WHERE source_id=$1 AND policy_id=$2 AND version=$3',[reference.sourceId,reference.id,reference.version]))[0];
  if(!row)return null;
  const original=row.record as EditorialPolicyRecord;
  const candidate=await this.historical(db,original.reference,scope??original.scope);
  const active=candidate?this.activated(candidate):null;
  return active&&hashContextValue(active.reference)===hashContextValue(reference)?active:null;
 }
 async pinCandidate(db:ContextQueryClient,reference:EditorialSourceReference,scope:EditorialSourceScope){
  await lockEditorialDiscovery(db,scope);
  const candidate=await this.historical(db,reference,scope,true);
  if(!candidate||candidate.governance==='revoked')fail('review_policy_unavailable');return candidate;
 }
 async pinActive(db:ContextQueryClient,reference:EditorialSourceReference,scope:EditorialSourceScope):Promise<EditorialPolicyRecord>{
  const current=await this.current(db,scope);
  if(!current||hashContextValue(current.reference)!==hashContextValue(reference)){
   if(!this.authority&&!current){await this.pinCandidate(db,reference,scope);fail('review_policy_approval_authority_unavailable');}
   fail('review_policy_unavailable');
  }
  return current;
 }
 private async govern(action:'approved'|'activated',reference?:EditorialSourceReference,scope?:EditorialSourceScope,reason?:string){
  const authority=this.authority;
  if(!authority||!reference||!scope||typeof reason!=='string'||!reason.trim()||Buffer.byteLength(reason)>2000)
   fail(action==='approved'?'review_policy_approval_authority_unavailable':'review_policy_activation_authority_unavailable');
  return this.transaction(async db=>{
   await lockEditorialDiscovery(db,scope);
   const actor=await authority.authorize(db,scope,action);
   if(typeof actor!=='string'||!actor.trim()||Buffer.byteLength(actor)>160)fail('review_policy_governance_forbidden');
   await db.query('SELECT version FROM discovery_editorial_policy_versions WHERE source_id=$1 AND policy_id=$2 AND version=$3 FOR UPDATE',[reference.sourceId,reference.id,reference.version]);
   const candidate=await this.historical(db,reference,scope);
   if(!candidate||candidate.governance!==(action==='approved'?'content_validated':'approved'))fail('review_policy_governance_conflict');
   if(action==='activated'&&await this.current(db,scope))fail('review_policy_activation_conflict');
   await db.query('INSERT INTO discovery_editorial_policy_events(source_id,policy_id,version,revision,action,attributed_actor,reason) VALUES($1,$2,$3,$4,$5,$6,$7)',[reference.sourceId,reference.id,reference.version,candidate.events.length+1,action,actor,reason]);
   if(await authority.authorize(db,scope,action)!==actor)fail('review_policy_governance_forbidden');
   return action==='activated'?this.current(db,scope):null;
  });
 }
 async approve(reference?:EditorialSourceReference,scope?:EditorialSourceScope,reason?:string){return this.govern('approved',reference,scope,reason)}
 async activate(reference?:EditorialSourceReference,scope?:EditorialSourceScope,reason?:string){return this.govern('activated',reference,scope,reason)}
}
