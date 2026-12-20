import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {createContextManifest,hashContextText,type ContextManifestIdentity} from './context-manifest';
import {newOperationalMemorySelection,operationalMemorySelection,retrieveOperationalMemory} from './operational-memory';
import type {Db} from '../db';
import {selectOperationalMemory} from '../application/operational-memory';

const scope:ContextManifestIdentity={runtimeId:'dev',projectId:randomUUID(),workspaceId:randomUUID(),actorId:randomUUID(),queue:'card_runs',runId:'pending',cardId:randomUUID(),cardRevision:3,executor:'codex',executionType:'card_execution'};
const selection=newOperationalMemorySelection();
function fixture(overrides:Partial<ContextManifestIdentity>={}){
  const identity={...scope,runId:randomUUID(),cardRevision:2,...overrides};
  const manifest=createContextManifest({identity,sources:[],configuration:{effort:'medium',hidden:'private material'},git:null,checkout:null,assemblyPolicy:'fixture',material:{contextHash:hashContextText('fixture'),promptHash:hashContextText('fixture')}});
  return {id:randomUUID(),queue:identity.queue,run_id:identity.runId,status:'success',finished_at:new Date(0),manifest,integrity_hash:manifest.integrityHash,model:'fixture-model',agent:'fixture-agent'};
}
test('operational memory uses verified prior revisions, fixed scope and bounded metadata',async()=>{
  const valid=fixture(),prompt=fixture({queue:'card_ai_runs'}),foreign=fixture({actorId:randomUUID()}),current=fixture({cardRevision:3}),wrongRuntime=fixture({runtimeId:'prod'}),corrupt={...fixture(),integrity_hash:'corrupt'};
  const db={query:async(sql:string,params:unknown[])=>{assert.match(sql,/authorized_board_members/);assert.match(sql,/r\.card_revision<\$5/);assert.match(sql,/r\.finished_at<=\$6/);assert.match(sql,/LIMIT \$9/);assert.deepEqual(params,[scope.cardId,scope.actorId,scope.projectId,scope.workspaceId,scope.cardRevision,selection.cutoff,scope.runtimeId,scope.runId,6]);return [valid,prompt,foreign,current,wrongRuntime,corrupt];}} as unknown as Db;
  const result=await retrieveOperationalMemory(db,scope,selection);
  assert.equal(result?.metadata.selectedCount,2);assert.equal(result?.metadata.candidateCount,6);
  assert.ok(result?.sources.every(source=>source.trust==='historical'&&!source.required));
  assert.ok(result?.blocks.every(block=>block.section==='history'&&!block.text.includes('private material')));
  assert.deepEqual(result?.sources.map(source=>source.resourceId),[valid.id,prompt.id]);
});
test('replay preserves the captured cutoff and old manifests omit memory',async()=>{
  const manifest=fixture().manifest;
  assert.equal(operationalMemorySelection(manifest),null);
  const captured=createContextManifest({identity:manifest.identity,sources:manifest.sources,configuration:{operationalMemory:{...selection,selectedCount:2}},git:manifest.git,checkout:manifest.checkout,assemblyPolicy:manifest.assemblyPolicy,material:manifest.material});
  // Recreate using only the input fields, never mutate the immutable stored manifest.
  assert.deepEqual(operationalMemorySelection(captured),selection);
  const db={query:async()=>{throw Error('Unexpected query')}} as unknown as Db;
  assert.equal(await retrieveOperationalMemory(db,scope,null),null);
  assert.equal(await retrieveOperationalMemory(db,{...scope,workspaceId:null},selection),null);
});


test('memory use case enforces scope, cutoff, principal provenance and bounds through a source port',async()=>{
  const valid=fixture(),future={...fixture(),finished_at:new Date('2099-01-01')};
  const wrongQueueStatus={...fixture(),status:'error'};
  const reviewer=fixture();
  reviewer.manifest=createContextManifest({...reviewer.manifest,configuration:{collaborationAgent:{strategy:'registered_review'}}});
  reviewer.integrity_hash=reviewer.manifest.integrityHash;
  const tooMany=[valid,future,wrongQueueStatus,reviewer,fixture({projectId:randomUUID()}),fixture({cardRevision:3}),fixture()];
  let calls=0;
  const result=await selectOperationalMemory(async(s,selected,limit)=>{calls++;assert.deepEqual(s,scope);assert.deepEqual(selected,selection);assert.equal(limit,6);return tooMany;},value=>value==='fixture-model'?'[REDACTED]':value,scope,selection);
  assert.equal(calls,1);assert.equal(result?.metadata.candidateCount,6);assert.equal(result?.metadata.selectedCount,1);
  assert.equal(result?.sources[0].resourceId,valid.id);assert.ok(result?.blocks[0].text.includes('[REDACTED]'));
  assert.equal(await selectOperationalMemory(async()=>{throw Error('Unexpected read')},value=>value,scope,null),null);
});
