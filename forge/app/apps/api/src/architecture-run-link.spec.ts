import test from 'node:test';
import assert from 'node:assert/strict';
import type {Db} from './db';
import type {AccessService} from './access/access';
import {resolveArchitectureRunBinding,linkArchitectureRun} from './architecture-run-link';
const run='00000000-0000-4000-8000-000000000001',actor='00000000-0000-4000-8000-000000000002',card='00000000-0000-4000-8000-000000000003',project='00000000-0000-4000-8000-000000000004',manifest='00000000-0000-4000-8000-000000000005',event='00000000-0000-4000-8000-000000000006',hash='a'.repeat(64);
const row={source_run_id:run,source_card_id:card,source_project_id:project,card_revision:1,context_manifest_id:manifest,context_manifest_hash:hash,dispatch_digest:hash,facet_revision:2,action:'execute',executor:'plugin',created_at:new Date('2026-12-18T10:00:00Z'),finished_at:new Date('2026-12-18T10:00:10Z'),output:{summary:'private result',outputs:[]}};
const access={accountByEmail:async()=>({id:actor}),require:async(id:string,permission:string)=>{assert.equal(id,actor);assert.equal(permission,'environments.manage')}} as unknown as AccessService;
test('run binding uses successful actor-owned execution and discloses only fixed metadata',async()=>{
 const db={one:async(sql:string,params:unknown[])=>{assert.ok(sql.includes("status='success'"));assert.deepEqual(params,[run,actor]);return row;}} as unknown as Db;
 const result=await resolveArchitectureRunBinding(db,actor,run);assert.equal(result.cardId,card);assert.equal(result.runId,run);assert.equal(result.developmentFacetRevision,2);assert.ok(!JSON.stringify(result).includes('private result'));
 await assert.rejects(()=>resolveArchitectureRunBinding({one:async()=>null},actor,run));
});
test('event linkage keeps original chronology, replays without duplicate and rejects conflicting association',async()=>{
 let inserted=0;let previous:string|null=null;
 const db={one:async(sql:string)=>sql.includes('FROM users')?{id:actor}:row,pool:{connect:async()=>({query:async(sql:string,params?:unknown[])=>{
  if(sql.includes('SELECT created_at'))return {rows:[{created_at:new Date('2026-12-18T09:59:50Z')}]};
  if(sql.includes('SELECT actor_id='))return {rows:previous?[{same:JSON.stringify(JSON.parse(previous).binding)===params?.[1]}]:[]};
  if(sql.startsWith('INSERT')){inserted++;previous=String(params?.[1]);}return {rows:[]};},release(){}})}} as unknown as Db;
 const authority=async()=>({status:'available',actorId:actor,runId:run,cardId:card,projectId:project,cardRevision:1,dispatchDigest:hash,contextManifestId:manifest,contextManifestHash:hash});
 const payload={operation:'architecture_run_link',actorEmail:'test@example.invalid',runId:run,eventIds:[event]};
 assert.equal((await linkArchitectureRun(db,access,payload,authority)).links[0].relation,'before');assert.equal((await linkArchitectureRun(db,access,payload,authority)).links[0].replayed,true);assert.equal(inserted,1);
 previous=JSON.stringify({binding:{runId:'different-run'}});await assert.rejects(()=>linkArchitectureRun(db,access,payload,authority));assert.equal(inserted,1);
 await assert.rejects(()=>linkArchitectureRun(db,access,{...payload,eventIds:[event,event]},authority));
});

test('run receipts follow the Forge executor and action contract',async()=>{
 for(const executor of ['codex','plugin','unknown']){
  for(const action of ['review-code','analyze','implement-feature','execute','unknown']){
   const db={one:async()=>({...row,executor,action})} as unknown as Db;
   const result=resolveArchitectureRunBinding(db,actor,run);
   if(executor==='codex'&&['review-code','analyze','implement-feature'].includes(action)||executor==='plugin'&&action==='execute'){
    assert.equal((await result).action,action);
   }else await assert.rejects(result,/Recibo de execução incompleto/);
  }
 }
});
