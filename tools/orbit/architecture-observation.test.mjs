import test from 'node:test';
import assert from 'node:assert/strict';
import {psrObservation,knowledgeObservation,impactObservation,observationActor,observeArchitecture,operationResources,validationObservation,validationActorArguments} from './architecture-observation.mjs';

test('PSR reports observed counts, preserving missing plugin observations and status',()=>{
 const state={status:'NOT_VERIFIED',git:{workingTreeChangeCount:3},runtimes:[{id:'dev',projectionSummary:{total:5,divergent:1,digest:'a'},observed:{telemetry:{status:'available'}}}],runtimeOwnership:{pending:[],reviewed:[{}]},observabilityProbe:{}};
 const result=psrObservation(state);assert.equal(result.status,'not_verified');assert.equal(result.counters.observedSources,1);assert.equal(result.counters.activePlugins,null);assert.equal(result.counters.projectionDivergences,1);
});
test('knowledge counters distinguish creation, revision, reuse and retrieval without raw material',()=>{
 const record={revision:2,runtime:'shared',digest:'a'.repeat(64),sources:[{change:'changed'},{change:'unchanged'}],statements:['private']};
 assert.deepEqual(knowledgeObservation('reconcile',{written:true,idempotent:false,record}).counters,{createdRecords:0,updatedRecords:1,reusedRecords:0,reviewedSources:2,changedSources:1});
 const query=knowledgeObservation('query',{query:'secret query',runtime:'dev',indexedAt:'now',approximateTokens:12,results:[{hash:'a',text:'secret body',stale:false,authority:'delivery-review-receipt'}]});
 assert.equal(query.counters.reviewedChunks,1);assert.ok(!JSON.stringify(query).includes('secret'));
 const index=knowledgeObservation('index',{indexed:10,chunks:20,reused:8,updated:2,skipped:1,indexedAt:'now'});assert.equal(index.counters.reusedDocuments,8);
});
test('impact observations count technical references and explicit actor validation',()=>{
 const result=impactObservation({files:['secret-path'],impactedFiles:['secret-path','other-path'],runtimes:[{plugins:['a']}],checks:[{}],unknownFiles:[],conservative:false});
 assert.equal(result.counters.impactedFiles,2);assert.ok(!JSON.stringify(result).includes('secret-path'));assert.equal(observationActor({}),null);assert.throws(()=>observationActor({'actor-bootstrap':true,'actor-email':'test@example.invalid'}));
});

test('PSR health phase reports actual HTTP, ledger, identities and distinct database counts',()=>{
 const state={status:'NOT_VERIFIED',git:{workingTreeChangeCount:3},runtimes:[{id:'dev',projectionSummary:{total:5,divergent:0,digest:'a'},observed:{livePluginState:{status:'available',activePluginCount:3},serviceHealth:{status:'available'},databaseState:{status:'available',migrations:{status:'aligned'},databaseFingerprint:'hash'},core:{status:'aligned'}}}],runtimeOwnership:{pending:[],reviewed:[{}]},runtimeHealth:{status:'aligned'},databaseIsolation:{status:'distinct'},productRegistry:{status:'aligned',entries:[{runtime:'dev',status:'aligned'}]}};
 const result=psrObservation(state);assert.equal(result.phase,'runtime_health_observed');assert.equal(result.counters.healthyRuntimes,1);assert.equal(result.counters.alignedMigrationLedgers,1);assert.equal(result.counters.distinctDatabases,1);assert.ok(!JSON.stringify(result).includes('databaseFingerprint'));
});

test('PSR lifecycle phase reports eligible and installed plugins with local observation status',()=>{
 const state={status:'NOT_VERIFIED',git:{workingTreeChangeCount:0},runtimes:[{id:'dev',projectionSummary:{total:5,divergent:0,digest:'a'},observed:{livePluginState:{status:'available',activePluginCount:3,lifecycle:{status:'available',eligibleCount:5,installedCount:3},lifecycleComparison:{status:'aligned'}},serviceHealth:{status:'available'},databaseState:{status:'available',migrations:{status:'aligned'}},core:{status:'aligned'}}}],runtimeOwnership:{pending:[],reviewed:[]},runtimeHealth:{status:'aligned'},databaseIsolation:{status:'distinct'}};
 const result=psrObservation(state);assert.equal(result.phase,'runtime_lifecycle_observed');assert.equal(result.status,'recorded');
 assert.equal(result.counters.lifecycleCatalogs,1);assert.equal(result.counters.eligiblePlugins,5);assert.equal(result.counters.installedPlugins,3);assert.equal(result.counters.alignedPluginLifecycles,1);
 state.runtimeHealth.status='divergent';state.runtimes[0].observed.livePluginState.lifecycleComparison.status='divergent';
 const divergent=psrObservation(state);assert.equal(divergent.status,'partial');assert.equal(divergent.counters.divergentPluginLifecycles,1);
});

test('DA structural observations count symbols and test candidates without recording source',()=>{
 const result=impactObservation({files:['src/example.ts'],impactedFiles:['src/example.ts','src/example.spec.ts'],runtimes:[{plugins:['example']}],checks:[{}],unknownFiles:[],conservative:false,projectedFiles:[],testSelection:{unit:['src/example.spec.ts'],integration:[],browser:[],tooling:[]},structural:{status:'analyzed',summary:{changedSymbols:2,contractChanges:1,implementationChanges:2,unavailableFiles:0,migrations:0},files:[{symbols:[{name:'privateIdentifier'}]}]}});
 assert.equal(result.phase,'structural_impact_analyzed');assert.equal(result.counters.changedSymbols,2);assert.equal(result.counters.unitTests,1);assert.ok(!JSON.stringify(result).includes('privateIdentifier'));
});


test('DA emits the behavioral phase with bounded category counts when structural evidence is present',()=>{
 const result=impactObservation({files:['a.ts'],impactedFiles:['a.ts'],runtimes:[],checks:[],unknownFiles:[],conservative:false,projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:{status:'analyzed',summary:{changedSymbols:2,contractChanges:0,implementationChanges:2,unavailableFiles:0,migrations:0,behavioralChanges:1,behaviorUnclassified:1,behaviorCategories:{conditions:1,returns:0,errors:0,calls:1,assignments:0,asyncControl:0}}}});
 assert.equal(result.phase,'behavioral_impact_analyzed');assert.equal(result.counters.conditionChanges,1);assert.equal(result.counters.unclassifiedBehaviorChanges,1);
});


test('DA semantic observation counts exact proof coverage and unique evaluations without review contents',()=>{
 const result=impactObservation({files:['a.ts','b.ts'],impactedFiles:['a.ts','b.ts'],runtimes:[],checks:[],unknownFiles:[],conservative:false,projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:{status:'analyzed',summary:{changedSymbols:4,contractChanges:0,implementationChanges:4,unavailableFiles:0,migrations:0,behavioralChanges:4,behaviorUnclassified:0,behaviorCategories:{conditions:4,returns:2,errors:0,calls:2,assignments:0,asyncControl:0},semanticAnalysis:{proved:2,equivalent:0,expanded:2,narrowed:0,mixed:0,outputChanged:0,reviewRequired:2,guardProofs:0,partitionCases:8,evaluatedCases:4,reviewGroups:1,avoidedReviews:1,relocationGroups:1,relocationReviewSites:2,parsedPairs:1,reusedPairs:1}},semanticReview:{entries:[{symbol:'privateFixtureSymbol'}]}}});
 assert.equal(result.phase,'semantic_impact_analyzed');assert.equal(result.counters.semanticResolvedSymbols,2);assert.equal(result.counters.semanticEvaluatedCases,4);assert.equal(result.counters.semanticAvoidedReviews,1);assert.deepEqual(result.relocationCounters,{semanticRelocationGroups:1,semanticRelocationReviewSites:2});assert.doesNotMatch(JSON.stringify(result),/privateFixtureSymbol/);
});

test('CLI CPU is read before sending, and older Forge versions keep the original counters', async () => {
  const calls = [];
  let started = true;
  const data = impactObservation({files:['example.ts'],impactedFiles:[],runtimes:[],checks:[],unknownFiles:[]});
  const context = {
    root: '/fixture',
    config: {runtimes:[{id:'prod'}]},
    readOperationResources: () => {
      assert.equal(calls.length, 0);
      assert.equal(started, true);
      started = false;
      return {start:{userCPUTime:10,systemCPUTime:5},end:{userCPUTime:1244,systemCPUTime:5,maxRSS:64000},platform:'other'};
    },
  };
  const dependencies = {
    readEnvironment: () => ({ORBIT_FORGE_CODEX_ORIGIN:'http://127.0.0.1:3200',ORBIT_FORGE_CODEX_SECRET:'f'.repeat(32),ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1'}),
    request: async (request) => {
      const {observation} = await request.json();
      calls.push(observation);
      if (calls.length <= 2) return new Response(null, {status:400});
      return Response.json({status:'recorded',eventId:observation.eventId});
    },
  };
  const result = await observeArchitecture(context,data,{actorEmail:'fixture@example.invalid'},20,dependencies);
  assert.equal(result.status,'recorded');
  assert.equal(calls.length,3);
  assert.equal(calls[0].eventId,calls[1].eventId);
  assert.deepEqual(calls[2].counters,data.counters);
  assert.deepEqual(calls[0].counters,{...data.counters,cliCpuUserMicros:1234,cliCpuSystemMicros:0,cliPeakRssKiB:64000});
  assert.deepEqual(calls[1].counters,{...data.counters,cliCpuUserMicros:1234,cliCpuSystemMicros:0});
  assert.equal(calls[2].eventId,calls[0].eventId);
  assert.deepEqual(result.unpersistedCpu,{cliCpuUserMicros:1234,cliCpuSystemMicros:0});
  assert.deepEqual(result.unpersistedResources,{cliPeakRssKiB:64000});
  assert.deepEqual(result.observation,calls[2]);
  const libraryResult = await observeArchitecture({...context,readOperationResources:undefined},data,
    {actorEmail:'fixture@example.invalid'},1,dependencies);
  assert.deepEqual(libraryResult.observation.counters,data.counters);
});

test('resource usage keeps peak RSS and only emits filesystem deltas known on Linux', () => {
  const start = { userCPUTime:10,systemCPUTime:11,maxRSS:64000,fsRead:128,fsWrite:512 };
  const end = { userCPUTime:20,systemCPUTime:11,maxRSS:64000,fsRead:128,fsWrite:536 };
  assert.deepEqual(operationResources({start,end,platform:'linux'}), {
    cpu:{ cliCpuUserMicros:10,cliCpuSystemMicros:0 },
    additional:{ cliPeakRssKiB:64000,cliFilesystemInputs:0,cliFilesystemOutputs:24 },
  });
  assert.deepEqual(operationResources({start,end,platform:'win32'}).additional, { cliPeakRssKiB:64000 });
  assert.deepEqual(operationResources({start,end:{...end,fsWrite:1,maxRSS:0},platform:'linux'}).additional, {});
});

test('OKE reports only complete hash measurements and preserves CLI resources on older Forge', async () => {
  const result={indexed:900,chunks:2700,reused:899,updated:1,skipped:0,indexedAt:'2026-12-19T00:00:00Z'};
  const bank={status:'available',hashedChunks:3,reusedChunkHashes:2697};
  assert.equal(knowledgeObservation('index',{...result,bank:{...bank,status:'unavailable'}}).projectionCounters,undefined);
  assert.equal(knowledgeObservation('index',{...result,bank:{...bank,reusedChunkHashes:1}}).projectionCounters,undefined);
  const data=knowledgeObservation('index',{...result,bank});
  const calls=[];
  const context={
    root:'/fixture',
    config:{runtimes:[{id:'prod'}]},
    readOperationResources:()=>({
      start:{userCPUTime:0,systemCPUTime:0},
      end:{userCPUTime:123,systemCPUTime:16,maxRSS:32000},
      platform:'other',
    }),
  };
  const observation=await observeArchitecture(context,data,{actorEmail:'fixture@example.invalid'},10,{
    readEnvironment:()=>({ORBIT_FORGE_CODEX_ORIGIN:'http://127.0.0.1:3200',ORBIT_FORGE_CODEX_SECRET:'f'.repeat(32),ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1'}),
    request:async request=>{
      const event=(await request.json()).observation;
      calls.push(event);
      return calls.length===1?new Response(null,{status:400}):Response.json({status:'recorded',eventId:event.eventId});
    },
  });
  assert.equal(calls.length,2);
  assert.equal(calls[0].eventId,calls[1].eventId);
  assert.equal(calls[0].referenceHash,calls[1].referenceHash);
  assert.deepEqual(calls[0].counters,{...calls[1].counters,hashedIndexChunks:3,reusedIndexChunkHashes:2697});
  assert.equal(Object.hasOwn(calls[0],'projectionCounters'),false);
  assert.equal(calls[1].counters.cliPeakRssKiB,32000);
  assert.equal(observation.status,'recorded');
  assert.deepEqual(observation.unpersistedProjectionCounters,{hashedIndexChunks:3,reusedIndexChunkHashes:2697});
});

 test('validation counts executed, cached, failed and impeded checks without publishing output', () => {
   const checks = [{id:'first',status:'passed'}, {id:'cached',status:'cached'}, {id:'last',status:'failed',error:'private output'}, {id:'pending',status:'planned'}];
   const failed = validationObservation({ok:false,verificationStatus:'failed',checks},{runtimeId:'dev'});
   assert.deepEqual(failed.counters,{validationChecksPlanned:4,validationChecksExecuted:2,validationChecksPassed:1,validationChecksFailed:1,validationChecksCached:1,validationChecksBlocked:1,validationApprovals:0,validationFailures:1,validationImpediments:0});
   assert.doesNotMatch(JSON.stringify(failed),/private output/);
   const approved = validationObservation({ok:true,verificationStatus:'passed',checks:checks.slice(0,2)});
   assert.equal(approved.counters.validationApprovals,1);
   const blocked = validationObservation({ok:false,verificationStatus:'blocked',stages:[{commands:[{id:'core'}]}]},{core:true});
   assert.equal(blocked.counters.validationImpediments,1);
   assert.equal(blocked.counters.validationChecksBlocked,1);
   const changed = validationObservation({ok:false,verificationStatus:'failed',stages:[{commands:[{id:'core'}]}],commandResults:[{id:'core',status:'passed'}]},{core:true});
   assert.equal(changed.counters.validationImpediments,1);
   assert.equal(changed.counters.validationChecksBlocked,0);
   assert.equal(validationObservation({ok:true,verificationStatus:'passed',checks:[]}).counters.validationApprovals,0);
   assert.deepEqual(validationActorArguments(['verify','--actor-bootstrap','--run']),{args:['verify','--run'],actor:{actorBootstrap:true,actorEmail:undefined}});
   assert.throws(()=>validationActorArguments(['verify','--actor-email']));
   assert.throws(()=>validationActorArguments(['verify','--actor-bootstrap','--actor-bootstrap']));
 });

test('older Forge can retain PCE and base DA metrics when it rejects new relocation counts',async()=>{
  const calls=[];
  const data={...impactObservation({files:['old.ts','new.ts'],impactedFiles:[],runtimes:[],checks:[],unknownFiles:[]}),
    relocationCounters:{semanticRelocationGroups:1,semanticRelocationReviewSites:2},projectionCounters:{pceDependencyEdges:2,pceKnowledgeConflicts:0}};
  const receipt=await observeArchitecture({root:'/fixture',config:{runtimes:[{id:'prod'}]}},data,{actorEmail:'fixture@example.invalid'},1,{
    readEnvironment:()=>({ORBIT_FORGE_CODEX_ORIGIN:'http://127.0.0.1:3200',ORBIT_FORGE_CODEX_SECRET:'f'.repeat(32),ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1'}),
    request:async request=>{
      const event=(await request.json()).observation;calls.push(event);
      return calls.length===1?new Response(null,{status:400}):Response.json({status:'recorded',eventId:event.eventId});
    },
  });
  assert.equal(calls.length,2);
  assert.equal(calls[1].eventId,calls[0].eventId);
  assert.deepEqual(calls[1].counters,{...data.counters,...data.projectionCounters});
  assert.deepEqual(receipt.unpersistedRelocationCounters,data.relocationCounters);
  assert.equal(receipt.status,'recorded');
});


test('signature-only review counts preserve accurate behavioral telemetry on a historical Forge',async()=>{
  const result=impactObservation({files:['feature.ts'],impactedFiles:[],runtimes:[],checks:[],unknownFiles:[],projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:{status:'analyzed',summary:{changedSymbols:2,contractChanges:1,implementationChanges:1,unavailableFiles:0,migrations:0,behavioralChanges:1,behaviorUnclassified:0,behaviorCategories:{conditions:0,returns:1,errors:0,calls:0,assignments:0,asyncControl:0},semanticAnalysis:{proved:1,equivalent:1,reviewRequired:1,guardProofs:0,partitionCases:2,evaluatedCases:2,reviewGroups:1,avoidedReviews:0,relocationGroups:0,relocationReviewSites:0,relocationBasis:{'exact-named-declaration':0,'exact-member-declaration':0,'identical-named-body':0,'identical-member-body':0},bindingCandidatesObserved:0,signatureOnlyReviews:1,signatureReviewRequired:1,scopedBodyProofs:0,parsedPairs:1,reusedPairs:0}}}});
  assert.equal(result.semanticDetailCounters.semanticSignatureOnlyReviews,1);
  const calls=[];
  const receipt=await observeArchitecture({root:'/fixture',config:{runtimes:[{id:'prod'}]}},result,{actorEmail:'fixture@example.invalid'},1,{
    readEnvironment:()=>({ORBIT_FORGE_CODEX_ORIGIN:'http://127.0.0.1:3200',ORBIT_FORGE_CODEX_SECRET:'f'.repeat(32),ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1'}),
    request:async request=>{const event=(await request.json()).observation;calls.push(event);return calls.length===1?new Response(null,{status:400}):Response.json({status:'recorded',eventId:event.eventId});},
  });
  assert.equal(calls.length,2);assert.equal(calls[0].phase,'semantic_impact_analyzed');assert.equal(calls[1].phase,'behavioral_impact_analyzed');
  assert.equal(calls[1].counters.changedSymbols,2);assert.equal(calls[1].counters.implementationChanges,1);assert.equal(calls[1].counters.semanticReviewRequired,undefined);
  assert.equal(receipt.unpersistedSemanticCounters.semanticReviewRequired,1);assert.equal(receipt.unpersistedSemanticDetailCounters.semanticSignatureOnlyReviews,1);
  const moduleTargetCounters={semanticModuleAliases:1,semanticModuleSites:2,semanticModuleResolvedSites:2,semanticModuleAmbiguousSites:0,semanticModuleUnavailableSites:0,semanticModuleLimitedSites:0,semanticModuleDirectExportSites:2,semanticModuleUnconfirmedExportSites:0,semanticModuleIdenticalAliases:0,semanticModuleChangedAliases:1,semanticModuleMixedAliases:0,semanticModuleUnresolvedAliases:0,semanticModuleSameSpecifierChangedAliases:1,semanticModulePhysicalTargetsRead:2,semanticModuleUniqueTargetContents:2,semanticModuleReusedTargetContents:0};
  const targetCalls=[];
  const targetReceipt=await observeArchitecture({root:'/fixture',config:{runtimes:[{id:'prod'}]}},{...result,moduleTargetCounters},{actorEmail:'fixture@example.invalid'},1,{
    readEnvironment:()=>({ORBIT_FORGE_CODEX_ORIGIN:'http://127.0.0.1:3200',ORBIT_FORGE_CODEX_SECRET:'f'.repeat(32),ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1'}),
    request:async request=>{const event=(await request.json()).observation;targetCalls.push(event);return targetCalls.length===1?new Response(null,{status:400}):Response.json({status:'recorded',eventId:event.eventId});},
  });
  assert.equal(targetCalls.length,2);assert.equal(targetCalls[0].counters.semanticModuleSameSpecifierChangedAliases,1);
  assert.equal(targetCalls[1].phase,'semantic_impact_analyzed');assert.equal(targetCalls[1].counters.semanticModuleSameSpecifierChangedAliases,undefined);
  assert.deepEqual(targetReceipt.unpersistedModuleTargetCounters,moduleTargetCounters);

});
