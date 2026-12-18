import {randomUUID} from 'node:crypto';
import {canonicalContextJson,contextQueryRows,hashContextValue,type ContextQueryClient} from './context-manifest';
import {DiscoveryEditorialPolicyStore,lockEditorialDiscovery} from './discovery-editorial-policy-store';
import {editorialEvidenceHash,EditorialConditionsResolver,EditorialSourceError,editorialPolicyHash,type EditorialEvidenceAssessment,type EditorialSourceAuthority,type EditorialSourceReference,type EditorialSourceScope} from './discovery-review-sources';
import type {DiscoveryReviewPool} from './discovery-review-repository';

export const editorialEvidenceSourceId='orbit-editorial-evidence-store/1';
export type EvidenceObservation=Pick<EditorialEvidenceAssessment,'presence'|'compatibility'|'validUntil'>&{proofHash:string};
/** The composed host owns actual evidence assessment. Observe acquires any
 * required source locks in the caller transaction and verifies current sources.
 * Assessment states are never accepted from an untrusted command body. */
export type EditorialEvidenceHost={
 authorize:(db:ContextQueryClient,scope:EditorialSourceScope)=>Promise<void>;
 observe:(db:ContextQueryClient,scope:EditorialSourceScope)=>Promise<EvidenceObservation>;
};
function fail(code:string):never{throw new EditorialSourceError(code)}
const rows=async(db:ContextQueryClient,sql:string,p:unknown[]=[])=>contextQueryRows(await db.query(sql,p));
const equal=(a:unknown,b:unknown)=>hashContextValue(a)===hashContextValue(b);
const validTime=(v:string)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function validateObservation(observation:EvidenceObservation,now:string){
 if(!observation||!['present','missing','unknown'].includes(observation.presence)||
  !['unassessed','compatible','partially_compatible','incompatible','unavailable'].includes(observation.compatibility)||
  (observation.presence!=='present'&&!['unassessed','unavailable'].includes(observation.compatibility))||
  !/^[a-f0-9]{64}$/.test(observation.proofHash)||!validTime(observation.validUntil)||observation.validUntil<=now)
  fail('review_evidence_invalid');
}

/** Append-only assessments with historical lookup. A newer missing or
 * incompatible observation invalidates an earlier compatible assessment. */
export class DiscoveryEditorialEvidenceStore {
 constructor(private readonly pool:DiscoveryReviewPool,private readonly host:EditorialEvidenceHost){}

 async assess(scope:EditorialSourceScope):Promise<EditorialEvidenceAssessment>{
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
   await lockEditorialDiscovery(db,scope);
   await this.host.authorize(db,scope);
   const latest=await rows(db,'SELECT COALESCE(max(revision),0)::text AS revision FROM discovery_editorial_evidence_assessments WHERE discovery_id=$1',[scope.discoveryId]);
   const revision=Number(latest[0].revision)+1;
   const timestamp=(await rows(db,'SELECT clock_timestamp() AS verified_at'))[0].verified_at;
   const now=(timestamp instanceof Date?timestamp:new Date(String(timestamp))).toISOString();
   const observation=await this.host.observe(db,scope);
   validateObservation(observation,now);
   const body={schemaVersion:1 as const,scope,presence:observation.presence,compatibility:observation.compatibility,verifiedAt:now,validUntil:observation.validUntil,proofHash:observation.proofHash};
   const reference={sourceId:editorialEvidenceSourceId,id:randomUUID(),version:String(revision),hash:editorialEvidenceHash(body)};
   const record={...body,reference};
   await db.query('INSERT INTO discovery_editorial_evidence_assessments(id,discovery_id,revision,content_hash,record) VALUES($1,$2,$3,$4,$5::jsonb)',[reference.id,scope.discoveryId,revision,reference.hash,canonicalContextJson(record)]);
   await this.host.authorize(db,scope);
   await this.assertObservation(db,record);
   await db.query('COMMIT');
   return record;
  }catch(error){
   await db.query('ROLLBACK');
   if(error instanceof EditorialSourceError)throw error;
   return fail('review_evidence_store_failed');
  }finally{db.release();}
 }

 private verifiedRecord(value:unknown,scope?:EditorialSourceScope):EditorialEvidenceAssessment{
  const record=value as EditorialEvidenceAssessment,{reference,...body}=record;
  if(reference?.sourceId!==editorialEvidenceSourceId||reference.hash!==editorialEvidenceHash(body)||
    scope&&!equal(scope,record.scope))fail('review_evidence_integrity_invalid');
  return record;
 }

 async historical(db:ContextQueryClient,reference:EditorialSourceReference):Promise<EditorialEvidenceAssessment|null>{
  if(reference.sourceId!==editorialEvidenceSourceId)return null;
  const row=(await rows(db,'SELECT record FROM discovery_editorial_evidence_assessments WHERE id=$1 AND revision::text=$2 AND content_hash=$3',[reference.id,reference.version,reference.hash]))[0];
  if(!row)return null;
  const record=this.verifiedRecord(row.record);
  return equal(record.reference,reference)?record:null;
 }

 async current(db:ContextQueryClient,scope:EditorialSourceScope):Promise<EditorialEvidenceAssessment|null>{
  await lockEditorialDiscovery(db,scope);
  const row=(await rows(db,'SELECT record FROM discovery_editorial_evidence_assessments WHERE discovery_id=$1 ORDER BY revision DESC LIMIT 1',[scope.discoveryId]))[0];
  return row?this.verifiedRecord(row.record,scope):null;
 }

 private async assertObservation(db:ContextQueryClient,record:EditorialEvidenceAssessment){
  const observed=await this.host.observe(db,record.scope);
  if(record.proofHash!==observed.proofHash||record.presence!==observed.presence||record.compatibility!==observed.compatibility||
    Date.parse(record.validUntil)<=Date.now()||!validTime(observed.validUntil)||observed.validUntil<record.validUntil)fail('review_evidence_changed');
 }

 async pinCurrent(db:ContextQueryClient,record:EditorialEvidenceAssessment){
  const current=await this.current(db,record.scope);
  if(!current||!equal(current,record))fail('review_evidence_changed');
  await this.assertObservation(db,current);
 }
}

/** Compose the already-versioned policy and evidence sources through the
 * existing conditions contract. A transaction-scoped source pin is required
 * both at approval and at every use of a publication. */
export function createEditorialConditions(policies:DiscoveryEditorialPolicyStore,evidence:DiscoveryEditorialEvidenceStore){
 const authority:EditorialSourceAuthority={
  consistency:'postgresql_transaction',
  policySourceIds:['orbit-editorial-policy-store/1'],evidenceSourceIds:[editorialEvidenceSourceId],
  resolve:async(db,scope)=>({policy:await policies.current(db,scope),evidence:await evidence.current(db,scope)}),
  historical:async(db,reference,kind)=>kind==='policy'?policies.historicalActive(db,reference):evidence.historical(db,reference),
  pinCurrent:async(db,conditions)=>{
   if(!conditions.policy||!conditions.evidence)fail('review_conditions_unavailable');
   const active=await policies.pinActive(db,conditions.policy.reference,conditions.policy.scope);
   const {reference,...body}=active;
   if(reference.hash!==editorialPolicyHash(body)||!equal(active,conditions.policy))fail('review_policy_changed');
   await evidence.pinCurrent(db,conditions.evidence);
  },
 };
 return new EditorialConditionsResolver(authority);
}
