import assert from 'node:assert/strict';
import test from 'node:test';
import {reconciliationObservation,publishReconciliation} from './dsr-telemetry.mjs';

const hash='a'.repeat(64),eventId='00000000-0000-4000-8000-000000000001';
test('observations distinguish no-op convergence, blocked batches and unknown outcome',()=>{
 const before={discrepancies:[]};
 const aligned=reconciliationObservation({ok:true,after:before,batches:[],handoffs:[],dispatchRequested:false},before,9,hash,null,eventId);
 assert.deepEqual(aligned,{schemaVersion:1,eventId,authorityHash:hash,runtimeId:null,status:'success',durationMs:9,divergencesBefore:0,divergencesAfter:0,plannedBatches:0,verifiedBatches:0,blockedBatches:0,handoffs:0,dispatchedRuns:0,dispatchRequested:false});
 const blocked=reconciliationObservation({ok:false,after:{discrepancies:[1]},batches:[{status:'failed'},{status:'applied',verified:true}],handoffs:[{run:{runId:'r'}},{run:{runId:'r'}}],dispatchRequested:true},{discrepancies:[1,2]},10,hash,'dev');
 assert.equal(blocked.blockedBatches,1);assert.equal(blocked.verifiedBatches,1);assert.equal(blocked.dispatchedRuns,1);assert.equal(blocked.status,'blocked');
 assert.equal(reconciliationObservation(null,before,10,hash,null).divergencesAfter,null);
});
test('publishing only sends fixed metadata through signed gateway and never changes DSR success',async()=>{
 const context={root:'/fixture',config:{runtimes:[{id:'prod'}]}};
 const observation=reconciliationObservation(null,null,30,hash,null,eventId);
 const env={ORBIT_BOOTSTRAP_ROOT_EMAIL:'test@example.invalid',ORBIT_FORGE_CODEX_ORIGIN:'http://127.0.0.1:4001',ORBIT_FORGE_CODEX_SECRET:'fixture-secret-'.repeat(4),ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1'};
 const args={actorBootstrap:true};
 const ack=await publishReconciliation(context,observation,args,{readEnvironment:()=>env,request:async request=>{assert.equal(new URL(request.url).hostname,'127.0.0.1');assert.ok(request.headers.get('x-orbit-signature'));assert.deepEqual(await request.json(),{operation:'dsr_observation',actorEmail:env.ORBIT_BOOTSTRAP_ROOT_EMAIL,observation});return new Response(JSON.stringify({status:'recorded',eventId}))}});
 assert.deepEqual(ack,{status:'recorded',eventId});
 const absent=await publishReconciliation(context,observation,{}, {request:async()=>{throw Error('unexpected')}});assert.equal(absent.status,'not-recorded');
 const unavailable=await publishReconciliation(context,observation,args,{readEnvironment:()=>env,request:async()=>new Response('',{status:503})});assert.equal(unavailable.status,'unavailable');
});
