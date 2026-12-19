import test from 'node:test';
import assert from 'node:assert/strict';
import {psrObservation,knowledgeObservation,impactObservation,observationActor} from './architecture-observation.mjs';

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
 const result=impactObservation({files:['a.ts','b.ts'],impactedFiles:['a.ts','b.ts'],runtimes:[],checks:[],unknownFiles:[],conservative:false,projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:{status:'analyzed',summary:{changedSymbols:4,contractChanges:0,implementationChanges:4,unavailableFiles:0,migrations:0,behavioralChanges:4,behaviorUnclassified:0,behaviorCategories:{conditions:4,returns:2,errors:0,calls:2,assignments:0,asyncControl:0},semanticAnalysis:{proved:2,equivalent:0,expanded:2,narrowed:0,mixed:0,outputChanged:0,reviewRequired:2,guardProofs:0,partitionCases:8,evaluatedCases:4,reviewGroups:1,avoidedReviews:1,parsedPairs:1,reusedPairs:1}},semanticReview:{entries:[{symbol:'privateFixtureSymbol'}]}}});
 assert.equal(result.phase,'semantic_impact_analyzed');assert.equal(result.counters.semanticResolvedSymbols,2);assert.equal(result.counters.semanticEvaluatedCases,4);assert.equal(result.counters.semanticAvoidedReviews,1);assert.doesNotMatch(JSON.stringify(result),/privateFixtureSymbol/);
});
