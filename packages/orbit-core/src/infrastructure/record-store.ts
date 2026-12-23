import type { Payload } from '../domain/record-rules';
import type { ResolvedRecordReference, RecordKindContribution } from '../plugins/contract';
import type { Db } from '../db';
import type { PoolClient } from 'pg';
import type { ExtensionRecord, RecordTransaction, RecordStore, Version } from '../ports/record-store';
import { enqueueWebhookEvent } from '../plugins/webhook-event-enqueue';
const scopeKindSql = 'SELECT plugin_id,kind FROM extension_records WHERE id=$1';
const scopeOwnerSql = 'SELECT created_by FROM extension_records WHERE id=$1';
const scopedGrantSql =
  "SELECT user_id FROM access_grants WHERE user_id=$1 AND scope_type='extension_record' AND scope_id=$2";
const membershipsSql =
  'SELECT m.workspace_id FROM workspace_members m JOIN workspaces w ON w.id=m.workspace_id WHERE m.user_id=$1 AND w.archived_at IS NULL';
const scopedCandidatesSql =
  'SELECT id,workspace_id,kind FROM extension_records WHERE plugin_id=$1 AND kind=ANY($2::text[]) ORDER BY updated_at DESC LIMIT 200';
const calendarWindowSql = `SELECT id,workspace_id,state,revision,payload FROM extension_records
       WHERE plugin_id=$1 AND kind=$2 AND payload->>$3 >= $4 AND payload->>$3 <= $5
       ORDER BY payload->>$3,id LIMIT 5001`;
const recordWorkspaceSql = 'SELECT workspace_id FROM extension_records WHERE id=$1';
const accessRecordSql =
  'SELECT workspace_id,state,payload FROM extension_records WHERE id=$1 AND plugin_id=$2 AND kind=$3';
const recordOwnerSql = 'SELECT created_by FROM extension_records WHERE id=$1 AND plugin_id=$2 AND kind=$3';
const protocolNumberSql = "SELECT nextval('extension_protocol_seq')::text AS value";
const termAcceptanceSql =
  'SELECT 1 FROM extension_term_acceptances WHERE record_id=$1 AND revision=$2 AND user_id=$3 LIMIT 1';
const pinnedReferenceSql = `SELECT r.id,r.plugin_id AS "pluginId",r.kind,v.state,v.revision,v.payload
          FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id
          WHERE r.id=$1 AND r.workspace_id=$2 AND v.revision=$3`;
const attachmentsAvailableSql = "SELECT to_regclass('extension_record_attachments') IS NOT NULL AS available";
const attachmentTypesSql = `SELECT a.mime_type FROM extension_record_attachments a
          JOIN extension_records r ON r.id=a.record_id
          WHERE r.id=$1 AND r.workspace_id=$2
            AND a.revision=(SELECT max(v.revision) FROM extension_record_versions v WHERE v.record_id=r.id)
          ORDER BY a.created_at,a.id`;
const latestReferenceSql = `SELECT r.id,r.plugin_id AS "pluginId",r.kind,v.state,v.revision,v.payload
          FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id
          WHERE r.id=$1 AND r.workspace_id=$2
          ORDER BY v.revision DESC LIMIT 1`;
const lockScopeSql = "SELECT pg_advisory_xact_lock(hashtextextended($1::text || ':' || $2::text, 0))";
const countLatestByFieldSql = `WITH latest AS (
          SELECT DISTINCT ON (r.id) v.state,v.payload
          FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id
          WHERE r.workspace_id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND ($7::uuid IS NULL OR r.id<>$7::uuid)
          ORDER BY r.id,v.revision DESC
        )
        SELECT COUNT(*)::int AS count FROM latest
        WHERE state=$4 AND (payload->$5=to_jsonb($6::text) OR payload->$5 @> jsonb_build_array($6::text))`;
const countLatestMatchingSql = `WITH latest AS (
          SELECT DISTINCT ON (r.id) v.state,v.payload
          FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id
          WHERE r.workspace_id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND ($6::uuid IS NULL OR r.id<>$6::uuid)
          ORDER BY r.id,v.revision DESC
        ) SELECT COUNT(*)::int AS count FROM latest WHERE state=$4 AND payload @> $5::jsonb`;
const answerCountSql = `SELECT COUNT(*)::int AS count FROM extension_records
          WHERE workspace_id=$1 AND plugin_id=$2 AND kind=$3 AND state=$4 AND payload->$5=to_jsonb($6::text)`;
const answerGroupsSql = `SELECT answer.item->>$8 AS key,COUNT(*)::int AS count,
            AVG((answer.item->>$9)::numeric)::float8 AS average
          FROM extension_records r
          CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->$7)='array'
            THEN r.payload->$7 ELSE '[]'::jsonb END) AS answer(item)
          WHERE r.workspace_id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND r.state=$4
            AND r.payload->$5=to_jsonb($6::text) AND jsonb_typeof(answer.item->$9)='number'
            AND answer.item->>$8 IS NOT NULL
          GROUP BY answer.item->>$8 ORDER BY answer.item->>$8`;
const latestMatchingSql = `SELECT id,plugin_id AS "pluginId",kind,state,revision,payload FROM extension_records
             WHERE workspace_id=$1 AND plugin_id=$2 AND kind=$3 AND ($4::text IS NULL OR state=$4)
               AND payload @> $5::jsonb ORDER BY updated_at,id LIMIT $6`;
const linkedPolicyRecordsSql = `SELECT id,plugin_id AS "pluginId",kind,state,revision,'{}'::jsonb AS payload FROM extension_records
          WHERE workspace_id=$1 AND plugin_id=$2 AND kind=$3 AND ($4::text IS NULL OR state=$4)
            AND payload @> $5::jsonb ORDER BY updated_at,id LIMIT $6`;
const nextFieldValueSql = `WITH latest AS (
          SELECT DISTINCT ON (r.id) v.state,v.payload
          FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id
          WHERE r.workspace_id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND ($7::uuid IS NULL OR r.id<>$7::uuid)
          ORDER BY r.id,v.revision DESC
        ) SELECT COALESCE(MAX(CASE WHEN jsonb_typeof(payload->$5)='number' AND (payload->>$5) ~ '^[0-9]{1,9}$'
          THEN (payload->>$5)::integer ELSE NULL END),0)+1 AS next
          FROM latest WHERE state=$4 AND payload @> $6::jsonb`;
const targetOwnerSql = 'SELECT created_by FROM extension_records WHERE id=$1 AND workspace_id=$2 LIMIT 1';
const workspaceSql = 'SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL';
const relatedParentSql =
  'SELECT id FROM extension_records WHERE id=$1 AND workspace_id=$2 AND plugin_id=$3 AND kind=$4';
const listRecordsSql = `SELECT extension_records.*,extension_records.updated_at::text AS cursor_updated_at FROM extension_records
         WHERE workspace_id=$1 AND plugin_id=$2
           AND ($3::text IS NULL OR extension_records.kind=$3)
           AND ($4::timestamptz IS NULL OR (extension_records.updated_at,extension_records.id)<($4::timestamptz,$5::uuid))
         ORDER BY extension_records.updated_at DESC,extension_records.id DESC LIMIT $6`;
const ownRecordsSql =
  'SELECT * FROM extension_records WHERE plugin_id=$1 AND kind=$2 AND payload->>$3=$4 ORDER BY updated_at DESC,id';
const attachmentOwnerSql = 'SELECT plugin_id,kind FROM extension_records WHERE id=$1 FOR SHARE';
const insertAttachmentSql =
  'INSERT INTO extension_record_attachments(id,record_id,revision,file_name,mime_type,size_bytes,sha256,scan_status,data,uploaded_by,alt_text) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)';
const attachmentsSql =
  'SELECT id,file_name,mime_type,size_bytes,sha256,scan_status,data,uploaded_by,alt_text FROM extension_record_attachments WHERE record_id=$1 AND revision=$2 ORDER BY created_at,id';
const recordSql = 'SELECT * FROM extension_records WHERE id=$1 AND plugin_id=$2';
const revisionPayloadSql = 'SELECT state,payload FROM extension_record_versions WHERE record_id=$1 AND revision=$2';
const attachmentSql =
  'SELECT data,sha256,file_name,mime_type FROM extension_record_attachments WHERE record_id=$1 AND revision=$2 AND id=$3';
const publicRecordsSql = `SELECT r.*,w.name AS workspace_name FROM extension_records r
       JOIN workspaces w ON w.id=r.workspace_id AND w.archived_at IS NULL
       WHERE r.plugin_id=$1 AND r.kind=$2 AND r.state=ANY($3::text[])
       ORDER BY r.updated_at DESC,r.id LIMIT 500`;
const publicRecordSql = `SELECT r.*,w.name AS workspace_name FROM extension_records r
       JOIN workspaces w ON w.id=r.workspace_id AND w.archived_at IS NULL
       WHERE r.id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND r.state=ANY($4::text[])`;
const publicParentSql = `SELECT r.workspace_id,r.revision,w.name AS workspace_name FROM extension_records r
       JOIN workspaces w ON w.id=r.workspace_id AND w.archived_at IS NULL
       WHERE r.id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND r.state=ANY($4::text[])`;
const summaryCountsSql =
  'SELECT kind,state,count(*)::text AS count FROM extension_records WHERE workspace_id=$1 AND plugin_id=$2 AND kind=ANY($3::text[]) GROUP BY kind,state';
const summaryRecordsSql =
  'SELECT id,kind,state FROM extension_records WHERE workspace_id=$1 AND plugin_id=$2 AND kind=ANY($3::text[]) ORDER BY kind,state,id';
const historySql = 'SELECT * FROM extension_record_versions WHERE record_id=$1 ORDER BY revision DESC LIMIT 100';
const linksSql = 'SELECT * FROM extension_record_links WHERE record_id=$1 ORDER BY created_at';
const acceptancesSql =
  'SELECT revision,user_id,content_sha256,accepted_at FROM extension_term_acceptances WHERE record_id=$1 AND user_id=$2 ORDER BY revision DESC';
const versionPayloadSql = 'SELECT payload FROM extension_record_versions WHERE record_id=$1 AND revision=$2';
const versionSnapshotSql =
  'SELECT revision,state,payload,created_at,actor_id FROM extension_record_versions WHERE record_id=$1 AND revision=$2';
const lockKeySql = 'SELECT pg_advisory_xact_lock(hashtextextended($1,0))';
const priorOperationSql =
  'SELECT request_hash,response FROM extension_operations WHERE workspace_id=$1 AND plugin_id=$2 AND actor_id=$3 AND operation_key=$4';
const saveOperationSql =
  'INSERT INTO extension_operations(workspace_id,plugin_id,actor_id,operation_key,request_hash,response) VALUES($1,$2,$3,$4,$5,$6::jsonb)';
const previousStateSql = 'SELECT state FROM extension_record_versions WHERE record_id=$1 AND revision=$2';
const updateProtectedPayloadSql = 'UPDATE extension_records SET payload=$2::jsonb WHERE id=$1 AND revision=$3';
const saveVersionSql =
  'INSERT INTO extension_record_versions(record_id,revision,title,state,payload,reason,actor_id) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7)';
const auditSql = 'INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)';
const pinnedVersionSql = `SELECT r.id,r.workspace_id,r.plugin_id,r.kind,r.created_by,r.updated_by,v.*
      FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id WHERE r.id=$1 AND v.revision=$2`;
const duplicateSql =
  'SELECT id FROM extension_records WHERE workspace_id=$1 AND plugin_id=$2 AND kind=$3 AND payload->>$4=$5 AND ($6::uuid IS NULL OR id<>$6::uuid) LIMIT 1';
const linkedRecordSql = 'SELECT * FROM extension_records WHERE id=$1 AND workspace_id=$2 AND plugin_id=$3 AND kind=$4';
const userSql = 'SELECT id FROM users WHERE id=$1 AND NOT disabled';
const lockRecordSql = 'SELECT * FROM extension_records WHERE id=$1 FOR UPDATE';
const fileAuthorsSql =
  'SELECT uploaded_by FROM extension_files WHERE (record_id=$1 AND revision=$2) OR (record_id=$3 AND revision=$4)';
const createRecordSql =
  'INSERT INTO extension_records(id,workspace_id,plugin_id,kind,title,state,payload,created_by,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$8) RETURNING *';
const updateRecordSql =
  'UPDATE extension_records SET title=$2,payload=$3::jsonb,state=$4,revision=revision+1,updated_by=$5,updated_at=now() WHERE id=$1 RETURNING *';
const transitionAuditSql =
  "INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,'extension_record',$4)";
const createRelatedSql =
  'INSERT INTO extension_record_links(record_id,target_record_id,target_revision,relation,actor_id,workspace_id) VALUES($1,$2,1,$3,$4,$5)';
const roleTargetSql = 'SELECT id,is_root FROM users WHERE id=$1 AND NOT disabled';
const roleSql = 'SELECT id FROM access_roles WHERE id=$1';
const roleResourceSql = `SELECT r.id,r.plugin_id,r.kind FROM extension_records r JOIN extension_record_versions v ON v.record_id=r.id
         WHERE r.id=$1 AND r.workspace_id=$2 AND v.revision=r.revision`;
const invalidateSessionSql = 'UPDATE users SET session_version=session_version+1 WHERE id=$1';
const grantSql =
  "INSERT INTO access_grants(user_id,role_id,scope_type,scope_id) VALUES($1,$2,'extension_record',$3) ON CONFLICT DO NOTHING";
const revokeSql =
  "DELETE FROM access_grants WHERE user_id=$1 AND role_id=$2 AND scope_type='extension_record' AND scope_id=$3";
const pendingTransitionSql = `SELECT id FROM extension_records WHERE workspace_id=$1 AND plugin_id='documents' AND kind='review' AND state='published'
          AND payload->>'document_id'=$2 AND payload->>'decision'='approved'
          AND (payload->>'document_revision')::integer IN (SELECT revision FROM extension_record_versions WHERE record_id=$2::uuid AND payload->>'sha256'=$3 AND payload->>'file_revision'=$4) LIMIT 1`;
const insertLinkSql =
  'INSERT INTO extension_record_links(record_id,target_record_id,target_revision,relation,actor_id,workspace_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING *';
const acceptTermSql =
  'INSERT INTO extension_term_acceptances(record_id,revision,user_id,content_sha256) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING';
const createDocumentSql =
  "INSERT INTO extension_records(workspace_id,plugin_id,kind,title,state,payload,created_by,updated_by) VALUES($1,'documents','document',$2,'draft',$3::jsonb,$4,$4) RETURNING *";
const insertDocumentSql =
  'INSERT INTO extension_files(record_id,revision,data,sha256,uploaded_by) VALUES($1,$2,$3,$4,$5)';
const documentSql = 'SELECT data,sha256 FROM extension_files WHERE record_id=$1 AND revision=$2';
export class PostgresRecordStore implements RecordStore {
  constructor(private readonly db: Db) {}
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
  ) {
    let capacityProjection = '';
    const values: unknown[] = [workspace, plugin, kind, states, relationField, parentId];
    if (revisionField) {
      const revisionPlaceholder = values.length + 1;
      values.push(revisionField, revision);
      capacityProjection = `AND r.payload->>$${revisionPlaceholder}=($${revisionPlaceholder + 1}::integer)::text`;
    }
    const seatProjection = seatAvailability
      ? (() => {
          const capFieldParam = values.push(seatAvailability.capacityField);
          const reservationKindParam = values.push(seatAvailability.reservationKind);
          const reservedStatesParam = values.push(seatAvailability.reservedStates);
          const reservationRelationParam = values.push(seatAvailability.relationField);
          return `,GREATEST(COALESCE(NULLIF(r.payload->>$${capFieldParam},'')::integer,0)-COALESCE((
        SELECT COUNT(*)::integer FROM extension_records e
        WHERE e.workspace_id=r.workspace_id AND e.plugin_id=$2 AND e.kind=$${reservationKindParam}
          AND e.state=ANY($${reservedStatesParam}::text[]) AND e.payload->>$${reservationRelationParam}=r.id::text
      ),0),0)::integer AS seats_remaining`;
        })()
      : '';
    return this.db.query<ExtensionRecord & { seats_remaining?: number }>(
      `SELECT r.*${seatProjection} FROM extension_records r
       WHERE r.workspace_id=$1 AND r.plugin_id=$2 AND r.kind=$3 AND r.state=ANY($4::text[])
         AND r.payload->>$5=$6 ${capacityProjection}
       ORDER BY r.updated_at,r.id LIMIT 100`,
      values,
    );
  }

  async transaction<T>(work: (client: RecordTransaction) => Promise<T>) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(new PostgresRecordTransaction(client));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  scopeKind(values: [string]) {
    return this.db.one<{ plugin_id: string; kind: string }>(scopeKindSql, values);
  }
  scopeOwner(values: [string]) {
    return this.db.one<{ created_by: string }>(scopeOwnerSql, values);
  }
  scopedGrant(values: [string, string]) {
    return this.db.one<Record<string, unknown>>(scopedGrantSql, values);
  }
  memberships(values: [string]) {
    return this.db.query<{ workspace_id: string }>(membershipsSql, values);
  }
  scopedCandidates(values: [string, string[]]) {
    return this.db.query<{ id: string; workspace_id: string; kind: string }>(scopedCandidatesSql, values);
  }
  calendarWindow(values: [string, string, string, string, string]) {
    return this.db.query<{ id: string; workspace_id: string; state: string; revision: number; payload: Payload }>(
      calendarWindowSql,
      values,
    );
  }
  recordWorkspace(values: [string]) {
    return this.db.one<{ workspace_id: string }>(recordWorkspaceSql, values);
  }
  accessRecord(values: [string, string, string]) {
    return this.db.one<{ workspace_id: string; state: string; payload: Payload }>(accessRecordSql, values);
  }
  recordOwner(values: [string, string, string]) {
    return this.db.one<{ created_by: string }>(recordOwnerSql, values);
  }
  protocolNumber() {
    return this.db.query<{ value: string }>(protocolNumberSql);
  }
  termAcceptance(values: [string, number, string]) {
    return this.db.query<Record<string, unknown>>(termAcceptanceSql, values);
  }
  pinnedReference(values: [string, string, number]) {
    return this.db.query<ResolvedRecordReference>(pinnedReferenceSql, values);
  }
  attachmentsAvailable() {
    return this.db.one<{ available: boolean }>(attachmentsAvailableSql);
  }
  attachmentTypes(values: [string, string]) {
    return this.db.query<{ mime_type: string }>(attachmentTypesSql, values);
  }
  latestReference(values: [string, string]) {
    return this.db.query<ResolvedRecordReference>(latestReferenceSql, values);
  }
  lockScope(values: [string, string]) {
    return this.db.query<Record<string, unknown>>(lockScopeSql, values);
  }
  countLatestByField(values: [string, string, string, string, string, string, null | string]) {
    return this.db.query<{ count: number }>(countLatestByFieldSql, values);
  }
  countLatestMatching(values: [string, string, string, string, string, null | string]) {
    return this.db.query<{ count: number }>(countLatestMatchingSql, values);
  }
  answerCount(values: [string, string, string, string, string, string]) {
    return this.db.query<{ count: number }>(answerCountSql, values);
  }
  answerGroups(values: [string, string, string, string, string, string, string, string, string]) {
    return this.db.query<{ key: string; count: number; average: number }>(answerGroupsSql, values);
  }
  latestMatching(values: [string, string, string, null | string, string, number]) {
    return this.db.query<ResolvedRecordReference>(latestMatchingSql, values);
  }
  linkedPolicyRecords(values: [string, string, string, null | string, string, number]) {
    return this.db.query<ResolvedRecordReference>(linkedPolicyRecordsSql, values);
  }
  nextFieldValue(values: [string, string, string, string, string, string, null | string]) {
    return this.db.query<{ next: number }>(nextFieldValueSql, values);
  }
  targetOwner(values: [string, string]) {
    return this.db.query<{ created_by: string }>(targetOwnerSql, values);
  }
  workspace(values: [string]) {
    return this.db.one<Record<string, unknown>>(workspaceSql, values);
  }
  relatedParent(values: [string, string, string, string]) {
    return this.db.one<{ id: string }>(relatedParentSql, values);
  }
  listRecords(values: [string, string, null | string, null | string, null | string, number]) {
    return this.db.query<ExtensionRecord & { cursor_updated_at: string }>(listRecordsSql, values);
  }
  ownRecords(values: [string, string, string, string]) {
    return this.db.query<ExtensionRecord>(ownRecordsSql, values);
  }
  record(values: [string, string]) {
    return this.db.one<ExtensionRecord>(recordSql, values);
  }
  revisionPayload(values: [string, number]) {
    return this.db.one<{ state: string; payload: Payload }>(revisionPayloadSql, values);
  }
  attachment(values: [string, number, string]) {
    return this.db.one<{ data: Buffer; sha256: string; file_name: string; mime_type: string }>(attachmentSql, values);
  }
  publicRecords(values: [string, string, string[]]) {
    return this.db.query<ExtensionRecord & { workspace_name: string }>(publicRecordsSql, values);
  }
  publicRecord(values: [string, string, string, string[]]) {
    return this.db.one<ExtensionRecord & { workspace_name: string }>(publicRecordSql, values);
  }
  publicParent(values: [string, string, string, string[]]) {
    return this.db.one<{ workspace_id: string; revision: number; workspace_name: string }>(publicParentSql, values);
  }
  summaryCounts(values: [string, string, string[]]) {
    return this.db.query<{ kind: string; state: string; count: string }>(summaryCountsSql, values);
  }
  summaryRecords(values: [string, string, string[]]) {
    return this.db.query<{ id: string; kind: string; state: string }>(summaryRecordsSql, values);
  }
  history(values: [string]) {
    return this.db.query<Record<string, unknown>>(historySql, values);
  }
  links(values: [string]) {
    return this.db.query<Record<string, unknown>>(linksSql, values);
  }
  acceptances(values: [string, string]) {
    return this.db.query<Record<string, unknown>>(acceptancesSql, values);
  }
  versionPayload(values: [unknown, unknown]) {
    return this.db.one<{ payload: Payload }>(versionPayloadSql, values);
  }
  versionSnapshot(values: [string, number]) {
    return this.db.one<{
      revision: number;
      state: string;
      payload: Payload;
      created_at: string;
      actor_id: string;
    }>(versionSnapshotSql, values);
  }
  user(values: [string]) {
    return this.db.one<Record<string, unknown>>(userSql, values);
  }
  document(values: [string, unknown]) {
    return this.db.one<{ data: Buffer; sha256: string }>(documentSql, values);
  }
}
export class PostgresRecordTransaction implements RecordTransaction {
  constructor(private readonly db: PoolClient) {}
  async enqueue(record: ExtensionRecord, event: string, version?: number) {
    await enqueueWebhookEvent(this.db, record, event, version);
  }
  protocolNumber() {
    return this.db.query<{ value: string }>(protocolNumberSql);
  }
  termAcceptance(values: [string, number, string]) {
    return this.db.query<Record<string, unknown>>(termAcceptanceSql, values);
  }
  pinnedReference(values: [string, string, number]) {
    return this.db.query<ResolvedRecordReference>(pinnedReferenceSql, values);
  }
  attachmentsAvailable() {
    return this.db.query<{ available: boolean }>(attachmentsAvailableSql);
  }
  attachmentTypes(values: [string, string]) {
    return this.db.query<{ mime_type: string }>(attachmentTypesSql, values);
  }
  latestReference(values: [string, string]) {
    return this.db.query<ResolvedRecordReference>(latestReferenceSql, values);
  }
  lockScope(values: [string, string]) {
    return this.db.query<Record<string, unknown>>(lockScopeSql, values);
  }
  countLatestByField(values: [string, string, string, string, string, string, null | string]) {
    return this.db.query<{ count: number }>(countLatestByFieldSql, values);
  }
  countLatestMatching(values: [string, string, string, string, string, null | string]) {
    return this.db.query<{ count: number }>(countLatestMatchingSql, values);
  }
  answerCount(values: [string, string, string, string, string, string]) {
    return this.db.query<{ count: number }>(answerCountSql, values);
  }
  answerGroups(values: [string, string, string, string, string, string, string, string, string]) {
    return this.db.query<{ key: string; count: number; average: number }>(answerGroupsSql, values);
  }
  latestMatching(values: [string, string, string, null | string, string, number]) {
    return this.db.query<ResolvedRecordReference>(latestMatchingSql, values);
  }
  linkedPolicyRecords(values: [string, string, string, null | string, string, number]) {
    return this.db.query<ResolvedRecordReference>(linkedPolicyRecordsSql, values);
  }
  nextFieldValue(values: [string, string, string, string, string, string, null | string]) {
    return this.db.query<{ next: number }>(nextFieldValueSql, values);
  }
  targetOwner(values: [string, string]) {
    return this.db.query<{ created_by: string }>(targetOwnerSql, values);
  }
  attachmentOwner(values: [string]) {
    return this.db.query<{ plugin_id: string; kind: string }>(attachmentOwnerSql, values);
  }
  insertAttachment(values: [string, string, number, string, string, number, string, string, Buffer, string, string]) {
    return this.db.query<Record<string, unknown>>(insertAttachmentSql, values);
  }
  attachments(values: [string, number]) {
    return this.db.query<{
      id: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      sha256: string;
      scan_status: string;
      data: Buffer;
      uploaded_by: string;
      alt_text: string;
    }>(attachmentsSql, values);
  }
  lockKey(values: [string]) {
    return this.db.query<Record<string, unknown>>(lockKeySql, values);
  }
  priorOperation<T>(values: [string, string, string, string]) {
    return this.db.query<{ request_hash: string; response: T }>(priorOperationSql, values);
  }
  saveOperation(values: [string, string, string, string, string, string]) {
    return this.db.query<Record<string, unknown>>(saveOperationSql, values);
  }
  previousState(values: [string, number]) {
    return this.db.query<{ state: string }>(previousStateSql, values);
  }
  updateProtectedPayload(values: [string, string, number]) {
    return this.db.query<Record<string, unknown>>(updateProtectedPayloadSql, values);
  }
  saveVersion(values: [string, number, string, string, string, string, string]) {
    return this.db.query<Record<string, unknown>>(saveVersionSql, values);
  }
  audit(values: [string, string, string, string, string]) {
    return this.db.query<Record<string, unknown>>(auditSql, values);
  }
  pinnedVersion(values: [string, unknown]) {
    return this.db.query<Version>(pinnedVersionSql, values);
  }
  duplicate(values: [string, string, string, string, string, null | string]) {
    return this.db.query<Record<string, unknown>>(duplicateSql, values);
  }
  linkedRecord(values: [string, string, string, string]) {
    return this.db.query<ExtensionRecord>(linkedRecordSql, values);
  }
  lockRecord(values: [string]) {
    return this.db.query<ExtensionRecord>(lockRecordSql, values);
  }
  fileAuthors(values: [string, unknown, string, unknown]) {
    return this.db.query<{ uploaded_by: string }>(fileAuthorsSql, values);
  }
  createRecord(values: [string, string, string, string, string, string, string, string]) {
    return this.db.query<ExtensionRecord>(createRecordSql, values);
  }
  updateRecord(values: [string, string, string, string, string]) {
    return this.db.query<ExtensionRecord>(updateRecordSql, values);
  }
  transitionAudit(values: [string, string, string, string]) {
    return this.db.query<Record<string, unknown>>(transitionAuditSql, values);
  }
  createRelated(values: [string, string, string, string, string]) {
    return this.db.query<Record<string, unknown>>(createRelatedSql, values);
  }
  roleTarget(values: [string]) {
    return this.db.query<{ id: string; is_root: boolean }>(roleTargetSql, values);
  }
  role(values: [string]) {
    return this.db.query<Record<string, unknown>>(roleSql, values);
  }
  roleResource(values: [string, string]) {
    return this.db.query<{ id: string; plugin_id: string; kind: string }>(roleResourceSql, values);
  }
  invalidateSession(values: [string]) {
    return this.db.query<Record<string, unknown>>(invalidateSessionSql, values);
  }
  grant(values: [string, string, string]) {
    return this.db.query<Record<string, unknown>>(grantSql, values);
  }
  revoke(values: [string, string, string]) {
    return this.db.query<Record<string, unknown>>(revokeSql, values);
  }
  pendingTransition(values: [string, string, unknown, string]) {
    return this.db.query<Record<string, unknown>>(pendingTransitionSql, values);
  }
  insertLink(values: [string, string, number, string, string, string]) {
    return this.db.query<Record<string, unknown>>(insertLinkSql, values);
  }
  acceptTerm(values: [string, number, string, string]) {
    return this.db.query<Record<string, unknown>>(acceptTermSql, values);
  }
  createDocument(values: [string, string, string, string]) {
    return this.db.query<ExtensionRecord>(createDocumentSql, values);
  }
  insertDocument(values: [string, number, Buffer, string, string]) {
    return this.db.query<Record<string, unknown>>(insertDocumentSql, values);
  }
}
