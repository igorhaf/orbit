import { createHash, randomUUID } from 'node:crypto';
import { publishForgeObservation } from './dsr-telemetry.mjs';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const sum = (rows, field) => rows.every(row=>count(row[field])!==null) ? rows.reduce((n,row)=>n+row[field],0) : null;

/** Supplying an actor explicitly opts the local operation into the signed telemetry gateway. */
export function observationActor(options) {
  const actorBootstrap=options['actor-bootstrap']===true,actorEmail=options['actor-email'];
  if(options['actor-bootstrap']!==undefined&&!actorBootstrap||actorEmail!==undefined&&(typeof actorEmail!=='string'||!/^\S+@\S+\.\S+$/.test(actorEmail)||actorEmail.length>254)||actorBootstrap&&actorEmail)
    throw new Error('Use exatamente um ator válido para a observação arquitetural.');
  return actorBootstrap||actorEmail?{actorBootstrap,actorEmail}:null;
}

export function psrObservation(state) {
  const from=state.runtimes,projected=from.map(r=>r.projectionSummary),live=from.filter(r=>r.observed?.livePluginState?.status==='available');
  const observed=from.filter(r=>r.observed?.telemetry?.status==='available');
  const counters={runtimes:from.length,projections:sum(projected,'total'),projectionDivergences:sum(projected,'divergent'),ownershipPending:state.runtimeOwnership.pending.length,ownershipReviewed:state.runtimeOwnership.reviewed.length,workingTreeChanges:count(state.git?.workingTreeChangeCount),liveCatalogs:live.length,activePlugins:live.length?sum(live.map(r=>r.observed.livePluginState),'activePluginCount'):null,observedSources:state.observabilityProbe?observed.length:null};
  const health=state.runtimeHealth?from.map(runtime=>runtime.observed):null;
  if(health){
    Object.assign(counters,{
      healthyRuntimes:health.filter(item=>item.serviceHealth?.status==='available').length,
      observedDatabases:health.filter(item=>item.databaseState?.status==='available').length,
      alignedMigrationLedgers:health.filter(item=>item.databaseState?.migrations?.status==='aligned').length,
      verifiedCoreIdentities:health.filter(item=>item.core?.status==='aligned').length,
      distinctDatabases:state.databaseIsolation?.status==='distinct'?health.length:state.databaseIsolation?.status==='shared-database-detected'?new Set(health.map(item=>item.databaseState?.databaseFingerprint).filter(Boolean)).size:null,
      alignedRegistryEntries:state.productRegistry?.status==='unavailable'?null:state.productRegistry?.entries.filter(entry=>from.some(item=>item.id===entry.runtime)&&entry.status==='aligned').length??null,
    });
  }
  const lifecycleObserved = health?.some(item=>item.livePluginState?.lifecycle);
  if(lifecycleObserved){
    const catalogs=health.filter(item=>item.livePluginState?.lifecycle?.status==='available');
    const compared=health.filter(item=>['aligned','divergent'].includes(item.livePluginState?.lifecycleComparison?.status));
    Object.assign(counters,{
      lifecycleCatalogs:catalogs.length,
      eligiblePlugins:catalogs.length?sum(catalogs.map(item=>item.livePluginState.lifecycle),'eligibleCount'):null,
      installedPlugins:catalogs.length?sum(catalogs.map(item=>item.livePluginState.lifecycle),'installedCount'):null,
      alignedPluginLifecycles:compared.length?compared.filter(item=>item.livePluginState.lifecycleComparison.status==='aligned').length:null,
      divergentPluginLifecycles:compared.length?compared.filter(item=>item.livePluginState.lifecycleComparison.status==='divergent').length:null,
    });
  }
  const phase=lifecycleObserved?'runtime_lifecycle_observed':health?'runtime_health_observed':'snapshot_observed';
  const status=state.status==='BLOCK'?'blocked':health?state.runtimeHealth.status==='aligned'?'recorded':state.runtimeHealth.status==='divergent'?'partial':'not_verified':state.status==='NOT_VERIFIED'?'not_verified':'recorded';
  return {component:'psr',phase,status,runtimeId:from.length===1?from[0].id:null,referenceHash:digest({git:state.git,projectionDigests:projected.map(p=>p.digest),status:state.status,phase,...(health?{runtimeHealth:state.runtimeHealth.status}:{}),counters}),counters};
}

export function knowledgeObservation(action,result) {
  if(action==='reconcile'){
    const record=result.record,refs=record.sources??[];
    const counters={createdRecords:result.written&&record.revision===1?1:0,updatedRecords:result.written&&record.revision>1?1:0,reusedRecords:result.idempotent?1:0,reviewedSources:refs.length,changedSources:refs.filter(ref=>ref.change!=='unchanged').length};
    return {component:'kr',phase:'record_reconciled',status:'recorded',runtimeId:record.runtime,referenceHash:record.digest,counters};
  }
  if(action==='index'){
    const counters={indexedDocuments:result.indexed,chunks:result.chunks,reusedDocuments:result.reused,updatedDocuments:result.updated,skippedDocuments:result.skipped};
    return {component:'oke',phase:'index_updated',status:'recorded',runtimeId:null,referenceHash:digest({indexedAt:result.indexedAt,counters}),counters};
  }
  if(action==='query'){
    const counters={retrievedChunks:result.results.length,staleChunks:result.results.filter(item=>item.stale).length,reviewedChunks:result.results.filter(item=>item.authority==='delivery-review-receipt').length,estimatedTokens:result.approximateTokens};
    return {component:'oke',phase:'knowledge_retrieved',status:'recorded',runtimeId:result.runtime==='all-explicit'?null:result.runtime,referenceHash:digest({indexedAt:result.indexedAt,refs:result.results.map(r=>r.hash),counters}),counters};
  }
  throw new Error('Operação de conhecimento sem contrato de observação.');
}

export function impactObservation(result) {
  const counters={changedFiles:result.files.length,impactedFiles:result.impactedFiles.length,affectedRuntimes:result.runtimes.length,affectedPluginReferences:result.runtimes.reduce((n,r)=>n+r.plugins.length,0),recommendedChecks:result.checks.length,unknownFiles:result.unknownFiles.length};
  const structural=result.structural;
  if(structural){
    const summary=structural.summary;
    Object.assign(counters,{changedSymbols:summary?.changedSymbols??null,contractChanges:summary?.contractChanges??null,implementationChanges:summary?.implementationChanges??null,structuralUnavailable:summary?.unavailableFiles??null,changedMigrations:summary?.migrations??null,projectedFiles:result.projectedFiles.length,unitTests:result.testSelection.unit.length,integrationTests:result.testSelection.integration.length,browserTests:result.testSelection.browser.length,toolingTests:result.testSelection.tooling.length});
  }
  const behavior=structural?.summary?.behaviorCategories;
  if(behavior)Object.assign(counters,{classifiedBehaviorChanges:structural.summary.behavioralChanges,unclassifiedBehaviorChanges:structural.summary.behaviorUnclassified,conditionChanges:behavior.conditions,returnChanges:behavior.returns,errorHandlingChanges:behavior.errors,callChanges:behavior.calls,assignmentChanges:behavior.assignments,asyncControlChanges:behavior.asyncControl});
  const semantic=structural?.summary?.semanticAnalysis;
  if(semantic)Object.assign(counters,{semanticResolvedSymbols:semantic.proved,semanticEquivalentSymbols:semantic.equivalent,semanticChangedSymbols:semantic.proved-semantic.equivalent,semanticReviewRequired:semantic.reviewRequired,semanticGuardProofs:semantic.guardProofs,semanticPartitionCases:semantic.partitionCases,semanticEvaluatedCases:semantic.evaluatedCases,semanticReviewGroups:semantic.reviewGroups,semanticAvoidedReviews:semantic.avoidedReviews,structuralPairsParsed:semantic.parsedPairs,structuralPairsReused:semantic.reusedPairs});
  return {component:'da',phase:semantic?'semantic_impact_analyzed':behavior?'behavioral_impact_analyzed':structural?'structural_impact_analyzed':'impact_analyzed',status:result.conservative||structural&&structural.status!=='analyzed'?'partial':'recorded',runtimeId:null,referenceHash:digest({files:result.files,impactedFiles:result.impactedFiles,structural:structural?digest(structural):null,counters}),counters};
}

export async function observeArchitecture(context, data, actor, durationMs) {
  const observation={schemaVersion:1,eventId:randomUUID(),durationMs,...data};
  return {...await publishForgeObservation(context,'architecture_observation',observation,actor),observation};
}
