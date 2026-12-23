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

/** Count the verification outcomes actually returned by the local runner. */
export function validationObservation(result, { core = false, runtimeId = null } = {}) {
  const planned = core ? result.stages.flatMap(stage => stage.commands) : result.checks;
  const outcomes = core ? result.commandResults ?? [] : planned;
  const passed = outcomes.filter(check => check.status === 'passed').length;
  const failed = outcomes.filter(check => check.status === 'failed').length;
  const cached = outcomes.filter(check => check.status === 'cached').length;
  const blocked = planned.length - passed - failed - cached;
  const approved = result.ok && result.verificationStatus === 'passed' && planned.length > 0 && blocked === 0 && failed === 0;
  const counters = {
    validationChecksPlanned: planned.length,
    validationChecksExecuted: passed + failed,
    validationChecksPassed: passed,
    validationChecksFailed: failed,
    validationChecksCached: cached,
    validationChecksBlocked: blocked,
    validationApprovals: Number(approved),
    validationFailures: Number(failed > 0),
    validationImpediments: Number(!approved && failed === 0),
  };
  return { component: 'validation', phase: core ? 'core_validation_observed' : 'verification_observed',
    status: approved ? 'recorded' : 'blocked', runtimeId,
    referenceHash: digest({ status: result.verificationStatus, checks: outcomes.map(check => ({ id: check.id, status: check.status, key: check.key, evidenceHash: check.evidenceHash })), counters }), counters };
}

/** Parse explicit actors without treating malformed options as anonymous runs. */
export function validationActorArguments(args) {
  const remaining = [];
  const options = {};
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--actor-bootstrap' || arg === '--actor-email') {
      const name = arg.slice(2);
      if (Object.hasOwn(options, name)) throw new Error('Ator de observação duplicado.');
      options[name] = arg === '--actor-bootstrap' ? true : args[++index] ?? false;
    } else remaining.push(arg);
  }
  return { args: remaining, actor: observationActor(options) };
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
  const visible=live.flatMap(runtime=>runtime.observed.livePluginState.plugins??[]);
  const completeCatalogs=live.length>0&&live.every(runtime=>runtime.observed.livePluginState.visiblePluginCount===runtime.observed.livePluginState.plugins?.length)
    &&visible.every(plugin=>Array.isArray(plugin.capabilities)&&Array.isArray(plugin.dependencies));
  const projectionCounters=completeCatalogs?{
    pluginAvailableCapabilities:visible.filter(plugin=>plugin.status==='active').reduce((total,plugin)=>total+plugin.capabilities.length,0),
    pluginDependencyReferences:visible.reduce((total,plugin)=>total+plugin.dependencies.length,0),
    pluginBlocked:visible.filter(plugin=>plugin.status==='blocked').length,
    pluginVersionDivergences:live.every(runtime=>Array.isArray(runtime.observed.livePluginState.versionDifferences))?live.reduce((total,runtime)=>total+runtime.observed.livePluginState.versionDifferences.length,0):null,
  }:undefined;
  return {component:'psr',phase,status,runtimeId:from.length===1?from[0].id:null,referenceHash:digest({git:state.git,projectionDigests:projected.map(p=>p.digest),status:state.status,phase,...(health?{runtimeHealth:state.runtimeHealth.status}:{}),counters}),counters,...(projectionCounters?{projectionCounters}:{})};
}

export function knowledgeObservation(action,result) {
  if(action==='reconcile'){
    const record=result.record,refs=record.sources??[];
    const counters={createdRecords:result.written&&record.revision===1?1:0,updatedRecords:result.written&&record.revision>1?1:0,reusedRecords:result.idempotent?1:0,reviewedSources:refs.length,changedSources:refs.filter(ref=>ref.change!=='unchanged').length};
    return {component:'kr',phase:'record_reconciled',status:'recorded',runtimeId:record.runtime,referenceHash:record.digest,counters};
  }
  if(action==='index'){
    const counters={indexedDocuments:result.indexed,chunks:result.chunks,reusedDocuments:result.reused,updatedDocuments:result.updated,skippedDocuments:result.skipped};
    const { hashedChunks, reusedChunkHashes } = result.bank ?? {};
    const projectionCounters = result.bank?.status === 'available'
      && boundedResource(hashedChunks) && boundedResource(reusedChunkHashes)
      && hashedChunks + reusedChunkHashes === result.chunks
      ? { hashedIndexChunks: hashedChunks, reusedIndexChunkHashes: reusedChunkHashes }
      : undefined;
    return {component:'oke',phase:'index_updated',status:'recorded',runtimeId:null,
      referenceHash:digest({indexedAt:result.indexedAt,counters}),counters,
      ...(projectionCounters ? { projectionCounters } : {})};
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
  if(behavior){
    // Forge's existing counters partition implementation changes. Effects of
    // signature-only changes remain in the full structural result and its
    // semantic review, but cannot be added to this older implementation count.
    const implementations=Array.isArray(structural.files)?structural.files.flatMap(file=>file.symbols??[]).filter(symbol=>symbol.implementationChanged):null;
    const count=category=>implementations?implementations.filter(symbol=>symbol.behavior.some(change=>change.category===category)).length:behavior[category];
    const classified=implementations?implementations.filter(symbol=>symbol.behavior.length>0).length:structural.summary.behavioralChanges;
    Object.assign(counters,{classifiedBehaviorChanges:classified,unclassifiedBehaviorChanges:implementations?implementations.length-classified:structural.summary.behaviorUnclassified,conditionChanges:count('conditions'),returnChanges:count('returns'),errorHandlingChanges:count('errors'),callChanges:count('calls'),assignmentChanges:count('assignments'),asyncControlChanges:count('asyncControl')});
  }
  const semantic=structural?.summary?.semanticAnalysis;
  if(semantic)Object.assign(counters,{semanticResolvedSymbols:semantic.proved,semanticEquivalentSymbols:semantic.equivalent,semanticChangedSymbols:semantic.proved-semantic.equivalent,semanticReviewRequired:semantic.reviewRequired,semanticGuardProofs:semantic.guardProofs,semanticPartitionCases:semantic.partitionCases,semanticEvaluatedCases:semantic.evaluatedCases,semanticReviewGroups:semantic.reviewGroups,semanticAvoidedReviews:semantic.avoidedReviews,structuralPairsParsed:semantic.parsedPairs,structuralPairsReused:semantic.reusedPairs});
  const relocationCounters=semantic&&boundedResource(semantic.relocationGroups)&&boundedResource(semantic.relocationReviewSites)
    ? {semanticRelocationGroups:semantic.relocationGroups,semanticRelocationReviewSites:semantic.relocationReviewSites}
    : undefined;
  const semanticDetails=semantic&&relocationCounters?{
    semanticSignatureOnlyReviews:semantic.signatureOnlyReviews,semanticSignatureReviews:semantic.signatureReviewRequired,semanticScopedBodyProofs:semantic.scopedBodyProofs,
    semanticExactMemberRelocations:semantic.relocationBasis?.['exact-member-declaration'],semanticNamedBodyRelocations:semantic.relocationBasis?.['identical-named-body'],semanticMemberBodyRelocations:semantic.relocationBasis?.['identical-member-body'],semanticBindingCandidatesObserved:semantic.bindingCandidatesObserved,
  }:null;
  const semanticDetailCounters=semanticDetails&&Object.values(semanticDetails).every(boundedResource)?semanticDetails:undefined;
  const target=semantic?.moduleTargets;
  const moduleTargetDetails=target&&semanticDetailCounters?{
    ...(target.namedReexportSites===undefined?{}:{
      semanticModuleNamedReexportSites:target.namedReexportSites,semanticModuleReexportCycleSites:target.reexportCycleSites,
      semanticModuleReexportLimitedSites:target.reexportLimitedSites,semanticModuleChangedOriginAliases:target.changedOriginAliases,
      semanticModuleReexportTargetsRead:target.reexportTargetsRead,
    }),
    semanticModuleAliases:target.identicalContentAliases+target.changedContentAliases+target.mixedContentAliases+target.unresolvedAliases,semanticModuleSites:target.sourceSites+target.destinationSites,
    semanticModuleResolvedSites:target.resolvedSites,semanticModuleAmbiguousSites:target.ambiguousSites,semanticModuleUnavailableSites:target.unavailableSites,semanticModuleLimitedSites:target.limitedSites,
    semanticModuleDirectExportSites:target.directExportSites,semanticModuleUnconfirmedExportSites:target.unconfirmedExportSites,
    semanticModuleIdenticalAliases:target.identicalContentAliases,semanticModuleChangedAliases:target.changedContentAliases,semanticModuleMixedAliases:target.mixedContentAliases,semanticModuleUnresolvedAliases:target.unresolvedAliases,
    semanticModuleSameSpecifierChangedAliases:target.sameSpecifierChangedContentAliases,
    semanticModulePhysicalTargetsRead:target.physicalTargetsRead,semanticModuleUniqueTargetContents:target.uniqueTargetContents,semanticModuleReusedTargetContents:target.reusedTargetContents,
  }:null;
  const moduleTargetCounters=moduleTargetDetails&&Object.values(moduleTargetDetails).every(boundedResource)?moduleTargetDetails:undefined;
  const summary=result.knowledgeImpact?.summary;
  const projectionCounters={pceDependencyEdges:Array.isArray(result.dependencyTrace)?result.dependencyTrace.length:null,pceKnowledgeConflicts:result.knowledgeImpact?.status==='observed'&&summary?summary.stale+summary.missing:null};
  return {component:'da',phase:semantic?'semantic_impact_analyzed':behavior?'behavioral_impact_analyzed':structural?'structural_impact_analyzed':'impact_analyzed',status:result.conservative||structural&&structural.status!=='analyzed'?'partial':'recorded',runtimeId:null,referenceHash:digest({files:result.files,impactedFiles:result.impactedFiles,structural:structural?digest(structural):null,counters}),counters,...(result.knowledgeImpact?{projectionCounters}:{}),...(relocationCounters?{relocationCounters}:{}),...(semanticDetailCounters?{semanticDetailCounters}:{}),...(moduleTargetCounters?{moduleTargetCounters}:{})};
}

export function dependencyCycleObservation(result){
  const audit=result.cycleAudit;
  if(!audit)throw new Error('A observação de ciclos exige inventário com ciclos.');
  const counters={pceCycleAnalyses:1,pceDependencyEdges:result.edges,pceSourceCycles:audit.sourceGraph.cycles,pceBoundaryViolations:audit.layerViolations.length};
  return {component:'pce',phase:'dependency_cycles_observed',status:result.ok===false?'partial':'recorded',runtimeId:result.runtime==='all'?null:result.runtime,referenceHash:digest({fingerprint:result.sourceFingerprint,counters}),counters};
}
const boundedResource = value => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000_000;
const validDelta = (start, end) => Number.isSafeInteger(start) && start >= 0
  && Number.isSafeInteger(end) && boundedResource(end - start);

export function operationResources({ start, end, platform }) {
  const cpu = validDelta(start.userCPUTime,end.userCPUTime) && validDelta(start.systemCPUTime,end.systemCPUTime)
    ? { cliCpuUserMicros: end.userCPUTime - start.userCPUTime, cliCpuSystemMicros: end.systemCPUTime - start.systemCPUTime }
    : {};
  const io = platform === 'linux' && validDelta(start.fsRead,end.fsRead) && validDelta(start.fsWrite,end.fsWrite)
    ? { cliFilesystemInputs: end.fsRead - start.fsRead, cliFilesystemOutputs: end.fsWrite - start.fsWrite }
    : {};
  // Peak RSS is process-wide since startup. Subtracting the initial peak would lose real memory use.
  const memory = boundedResource(end.maxRSS) && end.maxRSS > 0 ? { cliPeakRssKiB: end.maxRSS } : {};
  return { cpu, additional: { ...io, ...memory } };
}

export async function observeArchitecture(context, data, actor, durationMs, dependencies) {
  const measured = context.readOperationResources?.();
  const { cpu, additional } = measured ? operationResources(measured) : { cpu: {}, additional: {} };
  const { projectionCounters, semanticDetailCounters, moduleTargetCounters, relocationCounters: originalRelocationCounters, ...event } = data;
  let relocationCounters=originalRelocationCounters;
  let base = { schemaVersion: 1, eventId: randomUUID(), durationMs, ...event };
  const withCounters = counters => ({ ...base, counters: { ...base.counters, ...counters } });
  const hasCpu = Object.keys(cpu).length > 0;
  const hasAdditional = Object.keys(additional).length > 0;
  const publish = observation => publishForgeObservation(context, 'architecture_observation', observation, actor, dependencies);

  let observation = withCounters({ ...cpu, ...additional, ...projectionCounters, ...relocationCounters, ...semanticDetailCounters, ...moduleTargetCounters });
  let receipt = await publish(observation);
  const unpersisted = {};
  if (moduleTargetCounters && receipt.reason === 'gateway-http-400') {
    unpersisted.unpersistedModuleTargetCounters=moduleTargetCounters;
    observation=withCounters({ ...cpu,...additional,...projectionCounters,...relocationCounters,...semanticDetailCounters });
    receipt=await publish(observation);
  }
  if (semanticDetailCounters && receipt.reason === 'gateway-http-400') {
    unpersisted.unpersistedSemanticDetailCounters=semanticDetailCounters;
    if(semanticDetailCounters.semanticSignatureOnlyReviews>0){
      // The historical semantic invariant counts only body changes. Preserve
      // the exact structural/behavioral observation instead of changing counts.
      const semanticNames=['semanticResolvedSymbols','semanticEquivalentSymbols','semanticChangedSymbols','semanticReviewRequired','semanticGuardProofs','semanticPartitionCases','semanticEvaluatedCases','semanticReviewGroups','semanticAvoidedReviews','structuralPairsParsed','structuralPairsReused'];
      unpersisted.unpersistedSemanticCounters=Object.fromEntries(semanticNames.map(name=>[name,base.counters[name]]));
      unpersisted.unpersistedRelocationCounters=relocationCounters;
      base={...base,phase:'behavioral_impact_analyzed',counters:Object.fromEntries(Object.entries(base.counters).filter(([name])=>!semanticNames.includes(name)))};
      relocationCounters=undefined;
    }
    observation=withCounters({ ...cpu,...additional,...projectionCounters,...relocationCounters });
    receipt=await publish(observation);
  }
  if (relocationCounters && receipt.reason === 'gateway-http-400') {
    observation = withCounters({ ...cpu, ...additional, ...projectionCounters });
    receipt = await publish(observation);
    unpersisted.unpersistedRelocationCounters = relocationCounters;
  }
  if (projectionCounters && receipt.reason === 'gateway-http-400') {
    observation = withCounters({ ...cpu, ...additional });
    receipt = await publish(observation);
    unpersisted.unpersistedProjectionCounters = projectionCounters;
  }
  if (hasAdditional && receipt.reason === 'gateway-http-400') {
    observation = hasCpu ? withCounters(cpu) : base;
    receipt = await publish(observation);
    unpersisted.unpersistedResources = additional;
  }
  if (hasCpu && receipt.reason === 'gateway-http-400') {
    // Historical contracts reject unknown counters before persisting.
    observation = base;
    receipt = await publish(observation);
    unpersisted.unpersistedCpu = cpu;
  }
  return { ...receipt, ...unpersisted, observation };
}
