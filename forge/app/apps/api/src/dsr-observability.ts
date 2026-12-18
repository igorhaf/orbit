import {linkedObservationJoin,linkedObservationColumns} from './architecture-run-link';
import {HttpException} from '@nestjs/common';
import type {Db} from './db';
import type {AccessService} from './access/access';

type ReconciliationObservation={schemaVersion:1;eventId:string;authorityHash:string;runtimeId:string|null;status:'success'|'blocked'|'failed';durationMs:number;divergencesBefore:number|null;divergencesAfter:number|null;plannedBatches:number|null;verifiedBatches:number|null;blockedBatches:number|null;handoffs:number|null;dispatchedRuns:number|null;dispatchRequested:boolean|null};
const counters=['divergencesBefore','divergencesAfter','plannedBatches','verifiedBatches','blockedBatches','handoffs','dispatchedRuns'] as const;
const allowed=['schemaVersion','eventId','authorityHash','runtimeId','status','durationMs','dispatchRequested',...counters];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const object=(value:unknown):value is Record<string,unknown>=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));
const count=(value:unknown):value is number=>Number.isSafeInteger(value)&&Number(value)>=0&&Number(value)<=1_000_000;
export function validateDsrObservation(value:unknown):ReconciliationObservation {
 if(!object(value)||Object.keys(value).length!==allowed.length||Object.keys(value).some(key=>!allowed.includes(key))||
   value.schemaVersion!==1||typeof value.eventId!=='string'||!uuid.test(value.eventId)||typeof value.authorityHash!=='string'||! /^[a-f0-9]{64}$/.test(value.authorityHash)||
   value.runtimeId!==null&&(typeof value.runtimeId!=='string'||! /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value.runtimeId))||
   typeof value.status!=='string'||!['success','blocked','failed'].includes(value.status)||!Number.isSafeInteger(value.durationMs)||Number(value.durationMs)<0||Number(value.durationMs)>1_000_000_000||
   counters.some(key=>value[key]!==null&&!count(value[key]))||value.dispatchRequested!==null&&typeof value.dispatchRequested!=='boolean')throw new HttpException('Observação DSR inválida.',400);
 if(value.status!=='failed'&&(counters.some(key=>value[key]===null)||value.dispatchRequested===null)||value.status==='success'&&value.divergencesAfter!==0||
    count(value.plannedBatches)&&count(value.verifiedBatches)&&count(value.blockedBatches)&&value.verifiedBatches+value.blockedBatches>value.plannedBatches||
    count(value.dispatchedRuns)&&count(value.handoffs)&&value.dispatchedRuns>value.handoffs||value.dispatchRequested===false&&value.dispatchedRuns!==0)
   throw new HttpException('Contadores DSR inconsistentes.',400);
 return value as ReconciliationObservation;
}

/** Service-signature authenticated by the existing Forge gateway before entry.
 * Only bounded metadata can be persisted. Replays are serialized by receipt ID. */
export async function recordDsrObservation(db:Db,access:Pick<AccessService,'accountByEmail'|'require'>,payload:Record<string,unknown>){
 if(Object.keys(payload).some(key=>!['operation','actorEmail','observation'].includes(key))||typeof payload.actorEmail!=='string')throw new HttpException('Solicitação DSR inválida.',400);
 const observation=validateDsrObservation(payload.observation);
 const actor=await access.accountByEmail(payload.actorEmail);
 await access.require(actor.id,'environments.manage');
 const client=await db.pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['dsr-observation:'+observation.eventId]);
  const prior=(await client.query(`SELECT actor_id=$1::uuid AND details=$2::jsonb AS identical FROM delivery_audit WHERE event='dsr.reconcile' AND details->>'eventId'=$3 LIMIT 1`,[actor.id,JSON.stringify(observation),observation.eventId])).rows[0];
  if(prior&&!prior.identical)throw new HttpException('Identificador de observação DSR já utilizado.',409);
  if(!prior)await client.query("INSERT INTO delivery_audit(actor_id,event,details) VALUES($1,'dsr.reconcile',$2::jsonb)",[actor.id,JSON.stringify(observation)]);
  await client.query('COMMIT');
  return {status:'recorded',eventId:observation.eventId,replayed:Boolean(prior)};
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

export type ReconciliationWindow={reconciliations:number;converged:number;knownInitial:number;knownRemaining:number;divergencesBefore:number|null;divergencesAfter:number|null;plannedBatches:number|null;verifiedBatches:number|null;blockedBatches:number|null;handoffs:number|null;dispatchedRuns:number|null};
// Only fixed numeric fields of the audited receipt are projected. No raw JSON is exposed.
const numeric=(field:string)=>`CASE WHEN details->>'${field}' ~ '^[0-9]{1,7}$' THEN (details->>'${field}')::int END`;
export function dsrEventsSql(){return `SELECT ('forge_dsr:'||(details->>'eventId'))::text,'dsr',CASE WHEN details->>'status'='success' THEN 'converged' WHEN details->>'status'='failed' THEN 'execution_failed' ELSE 'remaining_discrepancies' END,details->>'status',${linkedObservationColumns},NULL::text,NULL::text,NULL::text,created_at,CASE WHEN details->>'durationMs' ~ '^[0-9]{1,10}$' THEN CASE WHEN (details->>'durationMs')::numeric<=1000000000 THEN (details->>'durationMs')::int END END,NULL::int,NULL::int,NULL::uuid,'forge'::text
 FROM delivery_audit ${linkedObservationJoin} WHERE event='dsr.reconcile' AND details->>'eventId' ~* '^[a-f0-9-]{36}$' AND details->>'status' IN ('success','blocked','failed') AND created_at>=now()-($6::int * interval '1 hour')`;}
export const dsrWindowCtes=`dsr_receipts AS (
 SELECT f.id,f.status,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at) AS bucket,
 ${numeric('divergencesBefore')} AS initial,${numeric('divergencesAfter')} AS remaining,${numeric('verifiedBatches')} AS verified,${numeric('blockedBatches')} AS blocked,${numeric('dispatchedRuns')} AS dispatched,
 ${numeric('plannedBatches')} AS planned,${numeric('handoffs')} AS handoffs
 FROM filtered f JOIN delivery_audit a ON f.id=('forge_dsr:'||(a.details->>'eventId'))::text WHERE f.component='dsr' AND a.event='dsr.reconcile'
 ), dsr_buckets AS (
 SELECT bucket,jsonb_build_object('reconciliations',count(*)::int,'converged',count(*) FILTER(WHERE status='success')::int,'knownInitial',count(initial)::int,'knownRemaining',count(remaining)::int,'divergencesBefore',sum(initial),'divergencesAfter',sum(remaining),'plannedBatches',sum(planned),'verifiedBatches',sum(verified),'blockedBatches',sum(blocked),'handoffs',sum(handoffs),'dispatchedRuns',sum(dispatched)) AS reconciliation FROM dsr_receipts GROUP BY bucket
 )`;
