// Public compatibility surface for the telemetry adapters.
export {
  parseProcIo,
  globalRuntimeResourceScope,
  normalizeRuntimeResources,
  integrationComponentInProduct,
  isObservedIntegrationComponent,
  isObservabilityComponent,
  observabilitySubsystems,
  type ObservabilitySubsystem,
  isObservabilitySubsystem,
  isObservabilityOperationMode,
  isObservabilityCardScope,
  normalizeModelCostReceipt,
  normalizeBudgetWindow,
  parseProductObservabilityRequest,
  connectionMeasurements,
  type ObservabilityConnection,
  type ConnectionWindowMetric,
  mergeRemoteResourceCounters,
  mergeRemoteBrowserResourceCounters,
  normalizeIntegrationCounters,
  normalizeCompactionCounters,
  normalizeRetrievalCounters,
  normalizeComponentEvidenceCounters,
  normalizeConnectionWindow
} from './domain/observability';
export {
  observabilityScopeSql,
  discoveryReviewAvailabilitySql,
  discoveryEventsSql,
  integrationGateEventsSql,
  agentResolutionEventsSql,
  recoveryEventsSql,
  modelBudgetEventsSql,
  modelCostReceiptsCtes,
  operationalAgentEventsSql,
  budgetWindowCtes,
  knowledgeGraphEventsSql,
  operationalMemoryEventsSql,
  semanticRetrievalEventsSql,
  retrievalObservationEventsSql,
  contextTransferEventsSql,
  remoteOperationCounterProjection,
  integrationTransportEventsSql,
  integrationTransportWindowCtes,
  retrievalWindowCtes,
  compactionWindowCtes,
  connectionWindowCtes,
  connectionWindowSelect
} from './infrastructure/observability-queries';
export {
  captureRuntimeResources
} from './infrastructure/process-resources';
export {
  productObservabilityPath,
  productObservabilityAudience,
  productObservabilitySchema,
  type RuntimeIoSample,
  type RuntimeResourceSample,
  type ResourceScope,
  type ObservabilityOperationMode,
  type ModelCostReceipt,
  type BudgetWindowMetric,
  type CompactionCounters
} from './ports/observability';
