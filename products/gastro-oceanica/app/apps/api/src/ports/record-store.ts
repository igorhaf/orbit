import type { Payload } from '../domain/record-rules';
import type { ResolvedRecordReference, RecordKindContribution } from '../plugins/contract';
export type ExtensionRecord = {
  id: string;
  workspace_id: string;
  plugin_id: string;
  kind: string;
  title: string;
  state: string;
  revision: number;
  payload: Payload;
  created_at?: string;
  created_by: string;
  updated_by: string;
};
export type Version = ExtensionRecord & { actor_id: string };
export interface RecordStore {
  publicChildren(
    workspace: string,
    plugin: string,
    kind: string,
    states: string[],
    relationField: string,
    parentId: string,
    revisionField: string | null,
    revision: number,
    seatAvailability: RecordKindContribution['seatAvailability'],
  ): Promise<(ExtensionRecord & { seats_remaining?: number })[]>;
  transaction<T>(work: (client: RecordTransaction) => Promise<T>): Promise<T>;
  scopeKind(values: [string]): Promise<{ plugin_id: string; kind: string } | null>;
  scopeOwner(values: [string]): Promise<{ created_by: string } | null>;
  scopedGrant(values: [string, string]): Promise<Record<string, unknown> | null>;
  memberships(values: [string]): Promise<{ workspace_id: string }[]>;
  scopedCandidates(values: [string, string[]]): Promise<{ id: string; workspace_id: string; kind: string }[]>;
  calendarWindow(
    values: [string, string, string, string, string],
  ): Promise<{ id: string; workspace_id: string; state: string; revision: number; payload: Payload }[]>;
  recordWorkspace(values: [string]): Promise<{ workspace_id: string } | null>;
  accessRecord(
    values: [string, string, string],
  ): Promise<{ workspace_id: string; state: string; payload: Payload } | null>;
  recordOwner(values: [string, string, string]): Promise<{ created_by: string } | null>;
  protocolNumber(): Promise<{ value: string }[]>;
  termAcceptance(values: [string, number, string]): Promise<Record<string, unknown>[]>;
  pinnedReference(values: [string, string, number]): Promise<ResolvedRecordReference[]>;
  attachmentsAvailable(): Promise<{ available: boolean } | null>;
  attachmentTypes(values: [string, string]): Promise<{ mime_type: string }[]>;
  latestReference(values: [string, string]): Promise<ResolvedRecordReference[]>;
  lockScope(values: [string, string]): Promise<Record<string, unknown>[]>;
  countLatestByField(
    values: [string, string, string, string, string, string, null | string],
  ): Promise<{ count: number }[]>;
  countLatestMatching(values: [string, string, string, string, string, null | string]): Promise<{ count: number }[]>;
  answerCount(values: [string, string, string, string, string, string]): Promise<{ count: number }[]>;
  answerGroups(
    values: [string, string, string, string, string, string, string, string, string],
  ): Promise<{ key: string; count: number; average: number }[]>;
  latestMatching(values: [string, string, string, null | string, string, number]): Promise<ResolvedRecordReference[]>;
  linkedPolicyRecords(
    values: [string, string, string, null | string, string, number],
  ): Promise<ResolvedRecordReference[]>;
  nextFieldValue(values: [string, string, string, string, string, string, null | string]): Promise<{ next: number }[]>;
  targetOwner(values: [string, string]): Promise<{ created_by: string }[]>;
  workspace(values: [string]): Promise<Record<string, unknown> | null>;
  relatedParent(values: [string, string, string, string]): Promise<{ id: string } | null>;
  listRecords(
    values: [string, string, null | string, null | string, null | string, number],
  ): Promise<(ExtensionRecord & { cursor_updated_at: string })[]>;
  ownRecords(values: [string, string, string, string]): Promise<ExtensionRecord[]>;
  record(values: [string, string]): Promise<ExtensionRecord | null>;
  revisionPayload(values: [string, number]): Promise<{ state: string; payload: Payload } | null>;
  attachment(
    values: [string, number, string],
  ): Promise<{ data: Buffer; sha256: string; file_name: string; mime_type: string } | null>;
  publicRecords(values: [string, string, string[]]): Promise<(ExtensionRecord & { workspace_name: string })[]>;
  publicRecord(
    values: [string, string, string, string[]],
  ): Promise<(ExtensionRecord & { workspace_name: string }) | null>;
  publicParent(
    values: [string, string, string, string[]],
  ): Promise<{ workspace_id: string; revision: number; workspace_name: string } | null>;
  summaryCounts(values: [string, string, string[]]): Promise<{ kind: string; state: string; count: string }[]>;
  summaryRecords(values: [string, string, string[]]): Promise<{ id: string; kind: string; state: string }[]>;
  history(values: [string]): Promise<Record<string, unknown>[]>;
  links(values: [string]): Promise<Record<string, unknown>[]>;
  acceptances(values: [string, string]): Promise<Record<string, unknown>[]>;
  versionPayload(values: [unknown, unknown]): Promise<{ payload: Payload } | null>;
  versionSnapshot(values: [string, number]): Promise<{
    revision: number;
    state: string;
    payload: Payload;
    created_at: string;
    actor_id: string;
  } | null>;
  user(values: [string]): Promise<Record<string, unknown> | null>;
  document(values: [string, unknown]): Promise<{ data: Buffer; sha256: string } | null>;
}
export interface RecordTransaction {
  enqueue(record: ExtensionRecord, event: string, version?: number): Promise<void>;
  protocolNumber(): Promise<{ rows: { value: string }[] }>;
  termAcceptance(values: [string, number, string]): Promise<{ rows: Record<string, unknown>[] }>;
  pinnedReference(values: [string, string, number]): Promise<{ rows: ResolvedRecordReference[] }>;
  attachmentsAvailable(): Promise<{ rows: { available: boolean }[] }>;
  attachmentTypes(values: [string, string]): Promise<{ rows: { mime_type: string }[] }>;
  latestReference(values: [string, string]): Promise<{ rows: ResolvedRecordReference[] }>;
  lockScope(values: [string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  countLatestByField(
    values: [string, string, string, string, string, string, null | string],
  ): Promise<{ rows: { count: number }[] }>;
  countLatestMatching(
    values: [string, string, string, string, string, null | string],
  ): Promise<{ rows: { count: number }[] }>;
  answerCount(values: [string, string, string, string, string, string]): Promise<{ rows: { count: number }[] }>;
  answerGroups(
    values: [string, string, string, string, string, string, string, string, string],
  ): Promise<{ rows: { key: string; count: number; average: number }[] }>;
  latestMatching(
    values: [string, string, string, null | string, string, number],
  ): Promise<{ rows: ResolvedRecordReference[] }>;
  linkedPolicyRecords(
    values: [string, string, string, null | string, string, number],
  ): Promise<{ rows: ResolvedRecordReference[] }>;
  nextFieldValue(
    values: [string, string, string, string, string, string, null | string],
  ): Promise<{ rows: { next: number }[] }>;
  targetOwner(values: [string, string]): Promise<{ rows: { created_by: string }[] }>;
  attachmentOwner(values: [string]): Promise<{ rows: { plugin_id: string; kind: string }[] }>;
  insertAttachment(
    values: [string, string, number, string, string, number, string, string, Buffer, string, string],
  ): Promise<{ rows: Record<string, unknown>[] }>;
  attachments(
    values: [string, number],
  ): Promise<{
    rows: {
      id: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      sha256: string;
      scan_status: string;
      data: Buffer;
      uploaded_by: string;
      alt_text: string;
    }[];
  }>;
  lockKey(values: [string]): Promise<{ rows: Record<string, unknown>[] }>;
  priorOperation<T>(
    values: [string, string, string, string],
  ): Promise<{ rows: { request_hash: string; response: T }[] }>;
  saveOperation(values: [string, string, string, string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  previousState(values: [string, number]): Promise<{ rows: { state: string }[] }>;
  updateProtectedPayload(values: [string, string, number]): Promise<{ rows: Record<string, unknown>[] }>;
  saveVersion(
    values: [string, number, string, string, string, string, string],
  ): Promise<{ rows: Record<string, unknown>[] }>;
  audit(values: [string, string, string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  pinnedVersion(values: [string, unknown]): Promise<{ rows: Version[] }>;
  duplicate(
    values: [string, string, string, string, string, null | string],
  ): Promise<{ rows: Record<string, unknown>[] }>;
  linkedRecord(values: [string, string, string, string]): Promise<{ rows: ExtensionRecord[] }>;
  lockRecord(values: [string]): Promise<{ rows: ExtensionRecord[] }>;
  fileAuthors(values: [string, unknown, string, unknown]): Promise<{ rows: { uploaded_by: string }[] }>;
  createRecord(
    values: [string, string, string, string, string, string, string, string],
  ): Promise<{ rows: ExtensionRecord[] }>;
  updateRecord(values: [string, string, string, string, string]): Promise<{ rows: ExtensionRecord[] }>;
  transitionAudit(values: [string, string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  createRelated(values: [string, string, string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  roleTarget(values: [string]): Promise<{ rows: { id: string; is_root: boolean }[] }>;
  role(values: [string]): Promise<{ rows: Record<string, unknown>[] }>;
  roleResource(values: [string, string]): Promise<{ rows: { id: string; plugin_id: string; kind: string }[] }>;
  invalidateSession(values: [string]): Promise<{ rows: Record<string, unknown>[] }>;
  grant(values: [string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  revoke(values: [string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  pendingTransition(values: [string, string, unknown, string]): Promise<{ rows: Record<string, unknown>[] }>;
  insertLink(values: [string, string, number, string, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  acceptTerm(values: [string, number, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
  createDocument(values: [string, string, string, string]): Promise<{ rows: ExtensionRecord[] }>;
  insertDocument(values: [string, number, Buffer, string, string]): Promise<{ rows: Record<string, unknown>[] }>;
}
