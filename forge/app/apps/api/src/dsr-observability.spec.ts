import assert from 'node:assert/strict';
import test from 'node:test';
import type {Db} from './db';
import type {AccessService} from './access/access';
import {recordDsrObservation,validateDsrObservation} from './dsr-observability';
const observation={schemaVersion:1,eventId:'00000000-0000-4000-8000-000000000001',authorityHash:'a'.repeat(64),runtimeId:null,status:'success',durationMs:12,divergencesBefore:0,divergencesAfter:0,plannedBatches:0,verifiedBatches:0,blockedBatches:0,handoffs:0,dispatchedRuns:0,dispatchRequested:false};
test('DSR audit accepts only bounded fixed metadata and consistent convergence',()=>{
 assert.deepEqual(validateDsrObservation(observation),observation);
 for(const invalid of [{...observation,rawPlan:'private text'},{...observation,status:['success']},{...observation,divergencesAfter:1},{...observation,verifiedBatches:1},{...observation,durationMs:-1}])assert.throws(()=>validateDsrObservation(invalid));
 assert.equal(validateDsrObservation({...observation,status:'failed',divergencesAfter:null,plannedBatches:null,verifiedBatches:null,blockedBatches:null,handoffs:null,dispatchedRuns:null,dispatchRequested:null}).divergencesAfter,null);
});
test('DSR audit demands environment management privilege and serializes receipt replay',async()=>{
 const actorId='00000000-0000-4000-8000-000000000010';const calls:string[]=[];let prior=false;let inserted=0;
 const db={pool:{connect:async()=>({query:async(sql:string)=>{calls.push(sql);if(sql.includes('SELECT actor_id='))return {rows:prior?[{identical:true}]:[]};if(sql.startsWith('INSERT')){inserted++;prior=true;}return {rows:[]}},release(){}})}} as unknown as Db;
 const access={accountByEmail:async(email:string)=>{assert.equal(email,'test@example.invalid');return {id:actorId}},require:async(id:string,permission:string)=>{assert.equal(id,actorId);assert.equal(permission,'environments.manage')}} as unknown as AccessService;
 const input={operation:'dsr_observation',actorEmail:'test@example.invalid',observation};
 assert.deepEqual(await recordDsrObservation(db,access,input),{status:'recorded',eventId:observation.eventId,replayed:false});
 assert.equal((await recordDsrObservation(db,access,input)).replayed,true);assert.equal(inserted,1);assert.ok(calls.some(sql=>sql.includes('pg_advisory_xact_lock')));
 await assert.rejects(()=>recordDsrObservation(db,{accountByEmail:access.accountByEmail,require:async()=>{throw Error('denied')}},input));assert.equal(inserted,1);
});
