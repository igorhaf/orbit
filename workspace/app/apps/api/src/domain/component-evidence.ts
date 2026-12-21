/** Additional metrics derive from existing persisted receipts. The versioned
 * extension keeps older signed-source consumers able to read the legacy view. */
export const componentEvidenceSchema='orbit-component-evidence/1';
export type ComponentEvidencePayload<Event,Metric>={schema:typeof componentEvidenceSchema;components:string[];events:Event[];metrics:Metric[]};
export const componentEvidenceCounters={
  pcr:['pcrCapturedReferences','pcrAvailableReferences','pcrUnavailableReferences','pcrSourceQueries','pcrReferenceReads','pcrChangedReferences','pcrCatalogQueries','pcrCatalogFailures','pcrCatalogVisibleSources','pcrCatalogDeclaredReferences'],
  ce:['ceResolvedContexts','ceRevalidations','ceIncompatibleContexts','ceUnavailableContexts','ceAdditionalRetrievals','ceAdditionalRetrievalFailures','ceResolutionAttempts','ceResolutionFailures','ceResolutionSuccesses'],
  cvm:['cvmBaseRevisions','cvmBaseChanges','cvmFacetRevisions','cvmFacetChanges','cvmSuccessionPredecessors','cvmSuccessionSuccessors','cvmDemandConflicts'],
  pce:['pceImpactAnalyses','pceAffectedFiles','pceAffectedPluginReferences','pceRecommendedChecks','pceUnknownFiles','pceContractChanges','pceDependencyEdges','pceKnowledgeConflicts','pceCycleAnalyses','pceSourceCycles','pceBoundaryViolations'],
  provider_process:['providerProcesses','providerProcessResourcesKnown','providerProcessCpuUserMs','providerProcessCpuSystemMs','providerProcessPeakRssKiB','providerProcessFilesystemInputs','providerProcessFilesystemOutputs','providerInteractiveTurns','providerInteractiveResourcesKnown','providerInteractiveOverlaps','providerInteractiveUnavailable','providerInteractiveInterrupted','providerInteractiveCpuUserMs','providerInteractiveCpuSystemMs','providerInteractiveRssBoundaryMaxKiB','providerInteractiveReadKiB','providerInteractiveWriteKiB'],
  plugin_operations:['pluginOperationsAttempted','pluginOperationsInvoked','pluginOperationsSucceeded','pluginOperationFailures','pluginOperationBlocks','pluginOperationCancellations'],
  plugin_architecture:['pluginCatalogsObserved','pluginActive','pluginEligible','pluginInstalled','pluginLifecycleDivergences','pluginAvailableCapabilities','pluginDependencyReferences','pluginBlocked','pluginVersionDivergences'],
} as const;
export const componentEvidenceComponents=Object.keys(componentEvidenceCounters);
export function isComponentEvidenceComponent(value:unknown):value is keyof typeof componentEvidenceCounters{return typeof value==='string'&&Object.hasOwn(componentEvidenceCounters,value);}

export function componentEvidenceSupportsProduct(component:string,product:string):boolean{
  if(!isComponentEvidenceComponent(component))return false;
  if(product==='forge')return true;
  if(component==='cvm'||component==='plugin_operations'||component==='provider_process')return ['workspace','rumo','gastro-oceanica'].includes(product);
  return (component==='pcr'||component==='ce')&&['workspace','rumo'].includes(product);
}
