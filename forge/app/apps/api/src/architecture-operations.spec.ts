import test from 'node:test';
import assert from 'node:assert/strict';
import type {Db} from './db';
import type {AccessService} from './access/access';
import {recordArchitectureObservation,validateArchitectureObservation} from './architecture-operations';
const observation={schemaVersion:1,eventId:'00000000-0000-4000-8000-000000000001',durationMs:12,component:'kr',phase:'record_reconciled',status:'recorded',runtimeId:'shared',referenceHash:'a'.repeat(64),counters:{createdRecords:1,updatedRecords:0,reusedRecords:0,reviewedSources:2,changedSources:1}};
test('operational receipt accepts fixed component counters and rejects arbitrary material and inconsistency',()=>{
 assert.deepEqual(validateArchitectureObservation(observation),observation);
 for(const invalid of [{...observation,raw:'private'},{...observation,component:'__proto__'},{...observation,phase:'constructor'},{...observation,counters:{...observation.counters,changedSources:3}},{...observation,counters:{...observation.counters,createdRecords:2}},{...observation,counters:{...observation.counters,reviewedSources:'private'}}])assert.throws(()=>validateArchitectureObservation(invalid));
});
test('operation record requires management permission and authentic replay is idempotent',async()=>{
 const actorId='00000000-0000-4000-8000-000000000010';let prior:string|null=null,inserted=0;
 const db={pool:{connect:async()=>({query:async(sql:string,args?:unknown[])=>{if(sql.includes('SELECT actor_id='))return {rows:prior?[{identical:prior===args?.[1]}]:[]};if(sql.startsWith('INSERT')){inserted++;prior=String(args?.[1]);}return {rows:[]}},release(){}})}} as unknown as Db;
 const access={accountByEmail:async()=>({id:actorId}),require:async(id:string,permission:string)=>{assert.equal(id,actorId);assert.equal(permission,'environments.manage')}} as unknown as AccessService;
 const payload={operation:'architecture_observation',actorEmail:'test@example.invalid',observation};
 assert.equal((await recordArchitectureObservation(db,access,payload)).replayed,false);assert.equal((await recordArchitectureObservation(db,access,payload)).replayed,true);assert.equal(inserted,1);
 await assert.rejects(()=>recordArchitectureObservation(db,access,{...payload,observation:{...observation,durationMs:13}}));assert.equal(inserted,1);
 await assert.rejects(()=>recordArchitectureObservation(db,{accountByEmail:access.accountByEmail,require:async()=>{throw Error('denied')}},payload));assert.equal(inserted,1);
});

test('PSR health observations retain historical phase compatibility and bound counts to observed runtimes',()=>{
 const base={...observation,component:'psr',phase:'snapshot_observed',status:'not_verified',counters:{runtimes:4,projections:20,projectionDivergences:0,ownershipPending:0,ownershipReviewed:2,workingTreeChanges:1,liveCatalogs:4,activePlugins:20,observedSources:4}};
 assert.deepEqual(validateArchitectureObservation(base),base);
 const health={...base,phase:'runtime_health_observed',counters:{...base.counters,healthyRuntimes:4,observedDatabases:4,alignedMigrationLedgers:4,verifiedCoreIdentities:4,distinctDatabases:4,alignedRegistryEntries:4}};
 assert.deepEqual(validateArchitectureObservation(health),health);
 assert.throws(()=>validateArchitectureObservation({...health,counters:{...health.counters,observedDatabases:2}}));
 const lifecycle={...health,phase:'runtime_lifecycle_observed',counters:{...health.counters,lifecycleCatalogs:4,eligiblePlugins:25,installedPlugins:20,alignedPluginLifecycles:3,divergentPluginLifecycles:1}};
 assert.deepEqual(validateArchitectureObservation(lifecycle),lifecycle);
 assert.throws(()=>validateArchitectureObservation({...lifecycle,counters:{...lifecycle.counters,installedPlugins:26}}));
 assert.throws(()=>validateArchitectureObservation({...lifecycle,counters:{...lifecycle.counters,divergentPluginLifecycles:2}}));
});

test('DA structural phase validates bounded counts while preserving previous receipt contracts',()=>{
 const base={...observation,component:'da',phase:'impact_analyzed',counters:{changedFiles:2,impactedFiles:6,affectedRuntimes:1,affectedPluginReferences:2,recommendedChecks:3,unknownFiles:0}};
 assert.deepEqual(validateArchitectureObservation(base),base);
 const structural={...base,phase:'structural_impact_analyzed',counters:{...base.counters,changedSymbols:3,contractChanges:1,implementationChanges:2,structuralUnavailable:0,changedMigrations:1,projectedFiles:2,unitTests:2,integrationTests:1,browserTests:0,toolingTests:0}};
 assert.deepEqual(validateArchitectureObservation(structural),structural);
 assert.throws(()=>validateArchitectureObservation({...structural,counters:{...structural.counters,contractChanges:4}}));
 const behavioral={...structural,phase:'behavioral_impact_analyzed',counters:{...structural.counters,classifiedBehaviorChanges:1,unclassifiedBehaviorChanges:1,conditionChanges:1,returnChanges:0,errorHandlingChanges:0,callChanges:1,assignmentChanges:0,asyncControlChanges:0}};
 assert.deepEqual(validateArchitectureObservation(behavioral),behavioral);
 assert.throws(()=>validateArchitectureObservation({...behavioral,counters:{...behavioral.counters,conditionChanges:2}}));
 assert.throws(()=>validateArchitectureObservation({...behavioral,counters:{...behavioral.counters,unclassifiedBehaviorChanges:2}}));
 const semantic={...behavioral,phase:'semantic_impact_analyzed',counters:{...behavioral.counters,semanticResolvedSymbols:1,semanticEquivalentSymbols:0,semanticChangedSymbols:1,semanticReviewRequired:1,semanticGuardProofs:1,semanticPartitionCases:8,semanticEvaluatedCases:8,semanticReviewGroups:1,semanticAvoidedReviews:0,structuralPairsParsed:2,structuralPairsReused:0}};
 assert.deepEqual(validateArchitectureObservation(semantic),semantic);
 for(const changes of [{semanticReviewRequired:2},{semanticEquivalentSymbols:1},{semanticAvoidedReviews:1},{semanticEvaluatedCases:9},{structuralPairsReused:1}])assert.throws(()=>validateArchitectureObservation({...semantic,counters:{...semantic.counters,...changes}}));
 const relocation={...semantic,counters:{...semantic.counters,semanticResolvedSymbols:0,semanticChangedSymbols:0,semanticReviewRequired:2,semanticAvoidedReviews:1,semanticRelocationGroups:1,semanticRelocationReviewSites:2}};
 assert.deepEqual(validateArchitectureObservation(relocation),relocation);
 for(const changes of [{semanticRelocationGroups:2},{semanticRelocationReviewSites:1},{semanticRelocationReviewSites:3},{semanticRelocationGroups:null},{semanticRelocationGroups:0}])
  assert.throws(()=>validateArchitectureObservation({...relocation,counters:{...relocation.counters,...changes}}));
 const {semanticRelocationReviewSites:sites,...incomplete}=relocation.counters;
 assert.equal(sites,2);
 assert.throws(()=>validateArchitectureObservation({...relocation,counters:incomplete}));
 assert.throws(()=>validateArchitectureObservation({...behavioral,counters:{...behavioral.counters,semanticRelocationGroups:1,semanticRelocationReviewSites:2}}));
 const detailed={...relocation,counters:{...relocation.counters,semanticReviewRequired:3,semanticReviewGroups:2,semanticSignatureOnlyReviews:1,semanticSignatureReviews:2,semanticScopedBodyProofs:1,semanticExactMemberRelocations:0,semanticNamedBodyRelocations:0,semanticMemberBodyRelocations:1,semanticBindingCandidatesObserved:1}};
 assert.deepEqual(validateArchitectureObservation(detailed),detailed);
 for(const changes of [{semanticSignatureOnlyReviews:0},{semanticSignatureReviews:1},{semanticScopedBodyProofs:2},{semanticNamedBodyRelocations:1},{semanticBindingCandidatesObserved:2}])
  assert.throws(()=>validateArchitectureObservation({...detailed,counters:{...detailed.counters,...changes}}));
 const targets={...detailed,counters:{...detailed.counters,semanticModuleAliases:3,semanticModuleSites:6,semanticModuleResolvedSites:4,semanticModuleAmbiguousSites:1,semanticModuleUnavailableSites:1,semanticModuleLimitedSites:0,semanticModuleDirectExportSites:3,semanticModuleUnconfirmedExportSites:1,semanticModuleIdenticalAliases:1,semanticModuleChangedAliases:1,semanticModuleMixedAliases:0,semanticModuleUnresolvedAliases:1,semanticModuleSameSpecifierChangedAliases:1,semanticModulePhysicalTargetsRead:4,semanticModuleUniqueTargetContents:2,semanticModuleReusedTargetContents:2}};
 assert.deepEqual(validateArchitectureObservation(targets),targets);
 const forwarded={...targets,counters:{...targets.counters,semanticModuleDirectExportSites:2,semanticModuleNamedReexportSites:1,
   semanticModuleChangedOriginAliases:1,semanticModuleReexportCycleSites:1,semanticModuleReexportLimitedSites:0,
   semanticModuleReexportTargetsRead:2,semanticModulePhysicalTargetsRead:6,semanticModuleUniqueTargetContents:4}};
 assert.deepEqual(validateArchitectureObservation(forwarded),forwarded);
 for(const changes of [{semanticModuleReexportCycleSites:2},{semanticModuleReexportLimitedSites:1},{semanticModuleReexportTargetsRead:6},{semanticModuleChangedOriginAliases:2},{semanticModuleNamedReexportSites:2}])
  assert.throws(()=>validateArchitectureObservation({...forwarded,counters:{...forwarded.counters,...changes}}));
 assert.throws(()=>validateArchitectureObservation({...targets,counters:{...targets.counters,semanticModuleReexportCycleSites:0}}));
 for(const changes of [{semanticModuleSites:5},{semanticModuleDirectExportSites:4},{semanticModuleAliases:4},{semanticModuleSameSpecifierChangedAliases:2},{semanticModuleResolvedSites:1025},{semanticModuleReusedTargetContents:3}])
  assert.throws(()=>validateArchitectureObservation({...targets,counters:{...targets.counters,...changes}}));
 const {semanticModuleSites,...partialTargets}=targets.counters;assert.equal(semanticModuleSites,6);
 assert.throws(()=>validateArchitectureObservation({...targets,counters:partialTargets}));
 const {semanticBindingCandidatesObserved:binding,...partialDetails}=detailed.counters;
 assert.equal(binding,1);
 assert.throws(()=>validateArchitectureObservation({...detailed,counters:partialDetails}));
});

test('CLI CPU requires both bounded integer counters and preserves measured zero', () => {
  const base = observation.counters;
  const counters = {...base,cliCpuUserMicros:14200,cliCpuSystemMicros:0};
  assert.deepEqual(validateArchitectureObservation({...observation,counters}).counters,counters);
  for (const invalid of [
    {...base,cliCpuUserMicros:14200},
    {...counters,cliCpuSystemMicros:null},
    {...counters,cliCpuUserMicros:1.5},
    {...counters,cliCpuSystemMicros:-1},
    {...counters,cliCpuUserMicros:1_000_000_001},
    {...counters,raw:'private'},
  ]) {
    assert.throws(() => validateArchitectureObservation({...observation,counters:invalid}));
  }
});

test('CLI RSS and I/O validate independently and reject incomplete measurements', () => {
  const base = observation.counters;
  const counters = {...base,cliPeakRssKiB:12345,cliFilesystemInputs:0,cliFilesystemOutputs:16};
  assert.deepEqual(validateArchitectureObservation({...observation,counters}).counters,counters);
  for (const invalid of [
    {...base,cliFilesystemInputs:0},
    {...base,cliPeakRssKiB:0},
    {...counters,cliFilesystemOutputs:null},
    {...counters,cliFilesystemInputs:1.5},
    {...counters,cliPeakRssKiB:-1},
  ]) assert.throws(() => validateArchitectureObservation({...observation,counters:invalid}));
});

test('OKE index hash counters represent the complete projection and reject mismatched or foreign phases', ()=>{
 const base={...observation,component:'oke',phase:'index_updated',counters:{indexedDocuments:2,chunks:7,reusedDocuments:1,updatedDocuments:1,skippedDocuments:0}};
 assert.deepEqual(validateArchitectureObservation(base),base);
 const measured={...base,counters:{...base.counters,hashedIndexChunks:0,reusedIndexChunkHashes:7}};
 assert.deepEqual(validateArchitectureObservation(measured),measured);
 for(const invalid of [
  {...base,counters:{...base.counters,reusedIndexChunkHashes:7}},
  {...measured,counters:{...measured.counters,hashedIndexChunks:null}},
  {...measured,counters:{...measured.counters,reusedIndexChunkHashes:6}},
  {...measured,counters:{...measured.counters,chunks:null}},
  {...observation,counters:{...observation.counters,hashedIndexChunks:0,reusedIndexChunkHashes:7}},
 ]) assert.throws(()=>validateArchitectureObservation(invalid));
});

 test('validation receipts reject invented approvals and inconsistent planned, executed and cached counts',()=>{
   const valid={...observation,component:'validation',phase:'verification_observed',runtimeId:null,counters:{validationChecksPlanned:3,validationChecksExecuted:2,validationChecksPassed:2,validationChecksFailed:0,validationChecksCached:1,validationChecksBlocked:0,validationApprovals:1,validationFailures:0,validationImpediments:0}};
   assert.deepEqual(validateArchitectureObservation(valid),valid);
   for(const counters of [{validationChecksExecuted:3},{validationChecksBlocked:1},{validationApprovals:0},{validationFailures:1},{validationChecksPassed:null}])assert.throws(()=>validateArchitectureObservation({...valid,counters:{...valid.counters,...counters}}));
   assert.throws(()=>validateArchitectureObservation({...valid,phase:'core_validation_observed'}));
   assert.throws(()=>validateArchitectureObservation({...valid,status:'blocked'}));
   const blocked={...valid,status:'blocked',phase:'core_validation_observed',counters:{...valid.counters,validationChecksExecuted:0,validationChecksPassed:0,validationChecksCached:0,validationChecksBlocked:3,validationApprovals:0,validationImpediments:1}};
   assert.deepEqual(validateArchitectureObservation(blocked),blocked);
 });
