/** Shared retention contract. Evidence and reviewed knowledge retain their history;
 * only rebuildable content is expired automatically. */
export const contextRetentionPolicy = {
  schemaVersion: 1,
  activeContext: { lifetime: 'execution', persist: 'authorized_evidence' },
  embeddingCache: { expireAfterIdleDays: 30, sweepIntervalMs: 24 * 60 * 60 * 1000 },
  operationalMemory: { selectionLimit: 6, access: 'current_authorized_previous_revisions', retention: 'retain_execution_evidence' },
  contextEvidence: { retention: 'immutable', purge: 'explicit_administrative_policy' },
  discoveryJournal: { retention: 'append_only', purge: 'explicit_administrative_policy' },
  reviewedKnowledge: { retention: 'version_history', retrieval: 'current_authorized_revision' },
} as const;
