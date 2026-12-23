import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { Db } from '../db';
import { openProtectedField, sealProtectedField } from '../data-protector';
import { verifyPluggyWebhookSignature } from '../plugins/pluggy-webhooks';
function constantSecret(actual: string, expected: string) {
  const left = Buffer.from(actual),
    right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

import type {
  FinanceStore,
  FinanceRuntime,
  Invalid,
  SettingsRow,
  ConnectionRow,
  SourceRow,
} from '../ports/rumo-finance';
export const financeRuntime: Pick<FinanceRuntime, 'uuid' | 'digest' | 'env' | 'open' | 'seal' | 'verify' | 'match'> = {
  uuid: randomUUID,
  digest: (value) => createHash('sha256').update(value).digest('hex'),
  env: process.env,
  open: openProtectedField,
  seal: sealProtectedField,
  verify: verifyPluggyWebhookSignature,
  match: constantSecret,
};
export class FinanceRepository implements FinanceStore {
  constructor(
    private readonly db: Db,
    private readonly invalid: Invalid,
  ) {}
  async declareKnowledge(
    userId: string,
    key: string,
    value: string,
    confidence: number | null,
    validUntil: string | null,
  ) {
    const client = await this.db.pool.connect();
    let id = '',
      revision = 0;
    try {
      await client.query('BEGIN');
      const prior = await client.query<{ id: string; revision: number }>(
        'SELECT id,revision FROM rumo_finance_knowledge WHERE owner_id=$1 AND knowledge_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE',
        [userId, key],
      );
      revision = (prior.rows[0]?.revision || 0) + 1;
      id = randomUUID();
      const ciphertext = sealProtectedField(
        { value },
        { pluginId: 'rumo-finance', kind: 'knowledge', recordId: id, revision, path: 'payload' },
      );
      if (prior.rows[0])
        await client.query(
          'UPDATE rumo_finance_knowledge SET valid_until=LEAST(valid_until,now()) WHERE id=$1 AND owner_id=$2',
          [prior.rows[0].id, userId],
        );
      await client.query(
        "INSERT INTO rumo_finance_knowledge(id,owner_id,knowledge_key,revision,source,confidence,value_ciphertext,valid_until,supersedes_id) VALUES($1,$2,$3,$4,'declared',$5,$6,$7,$8)",
        [id, userId, key, revision, confidence, ciphertext, validUntil, prior.rows[0]?.id || null],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      if (error instanceof Error && /unique/i.test(error.message))
        this.invalid('Outra gravação atualizou esta informação. Recarregue e tente de novo.', 409);
      throw error;
    } finally {
      client.release();
    }

    return { id, revision };
  }
  async erase(userId: string) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("DELETE FROM prompt_conversations WHERE owner_id=$1 AND agent_id='finance'", [userId]);
      await client.query('DELETE FROM rumo_finance_classifications WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_manual_entries WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_budgets WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_goals WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_knowledge WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_events WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_connections WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_settings WHERE owner_id=$1', [userId]);
      await client.query('DELETE FROM rumo_finance_categories WHERE owner_id=$1', [userId]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  settings(userId: string) {
    return this.db.one<SettingsRow>(
      'SELECT owner_id,revision,payload_ciphertext,enabled,sync_enabled,sync_interval_seconds,webhook_enabled,autonomy,last_test_at,last_test_status,updated_at FROM rumo_finance_settings WHERE owner_id=$1',
      [userId],
    );
  }
  updateConnection(
    ownerId: string,
    provider: string,
    itemId: string,
    expires: unknown,
    metadata: string | null,
    status: string | null,
    lease: string,
  ) {
    return this.db.one<ConnectionRow>(
      'UPDATE rumo_finance_connections SET status=$6,consent_expires_at=COALESCE($4,consent_expires_at),metadata_ciphertext=COALESCE($5,metadata_ciphertext),updated_at=now() WHERE owner_id=$1 AND provider=$2 AND provider_item_id=$3 AND sync_lease_token=$7 AND sync_lease_until>now() RETURNING id,owner_id,provider_item_id,status,consent_expires_at,last_attempt_at,last_success_at,last_error_code',
      [ownerId, provider, itemId, expires, metadata, status, lease],
    );
  }
  latestVersion(ownerId: string, itemId: string, kind: string, id: string) {
    return this.db.one<{ id: string; revision: number; source_hash: string }>(
      'SELECT id,revision,source_hash FROM rumo_finance_source_versions WHERE owner_id=$1 AND provider_item_id=$2 AND record_kind=$3 AND provider_record_id=$4 ORDER BY revision DESC LIMIT 1',
      [ownerId, itemId, kind, id],
    );
  }
  addVersion(
    id: string,
    ownerId: string,
    connectionId: string,
    itemId: string,
    kind: string,
    providerId: string,
    accountId: string | null,
    date: string | null,
    currency: string | null,
    direction: string | null,
    revision: number,
    hash: string,
    ciphertext: string,
    deleted: boolean,
    lease: string,
  ) {
    return this.db.query<Record<string, unknown>>(
      `INSERT INTO rumo_finance_source_versions(id,owner_id,connection_id,provider_item_id,record_kind,provider_record_id,account_ref,record_date,currency,direction,revision,source_hash,payload_ciphertext,deleted)
      SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14 FROM rumo_finance_connections WHERE id=$3 AND owner_id=$2 AND sync_lease_token=$15 AND sync_lease_until>now() FOR UPDATE RETURNING id`,
      [
        id,
        ownerId,
        connectionId,
        itemId,
        kind,
        providerId,
        accountId,
        date,
        currency,
        direction,
        revision,
        hash,
        ciphertext,
        deleted,
        lease,
      ],
    );
  }
  transactions(ownerId: string, itemId: string, id: string) {
    return this.db.query<{
      provider_record_id: string;
      record_date: Date | null;
      currency: string | null;
      direction: string | null;
    }>(
      `SELECT DISTINCT ON(provider_record_id) provider_record_id,record_date,currency,direction FROM rumo_finance_source_versions WHERE owner_id=$1 AND provider_item_id=$2 AND account_ref=$3 AND record_kind='transaction' ORDER BY provider_record_id,revision DESC`,
      [ownerId, itemId, id],
    );
  }
  accounts(ownerId: string, itemId: string) {
    return this.db.query<{ provider_record_id: string; currency: string | null }>(
      `SELECT DISTINCT ON(provider_record_id) provider_record_id,currency FROM rumo_finance_source_versions WHERE owner_id=$1 AND provider_item_id=$2 AND record_kind='account' ORDER BY provider_record_id,revision DESC`,
      [ownerId, itemId],
    );
  }
  finishSync(connectionId: string, ownerId: string, status: string, lease: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE rumo_finance_connections SET status=$3,last_success_at=now(),last_error_code=NULL,sync_lease_until=NULL,sync_lease_token=NULL,updated_at=now() WHERE id=$1 AND owner_id=$2 AND sync_lease_token=$4 AND sync_lease_until>now() RETURNING id',
      [connectionId, ownerId, status, lease],
    );
  }
  claimSync(ownerId: string, PROVIDER: string, itemId: string, lease: string) {
    return this.db.query<{ id: string }>(
      `INSERT INTO rumo_finance_connections(owner_id,provider,provider_item_id,status,sync_lease_until,sync_lease_token,last_attempt_at)
      VALUES($1,$2,$3,'pending',now()+interval '3 minutes',$4,now()) ON CONFLICT(owner_id,provider_item_id) DO UPDATE SET sync_lease_until=now()+interval '3 minutes',sync_lease_token=$4,last_attempt_at=now(),updated_at=now()
      WHERE rumo_finance_connections.sync_lease_until IS NULL OR rumo_finance_connections.sync_lease_until<now() RETURNING id`,
      [ownerId, PROVIDER, itemId, lease],
    );
  }
  failSync(ownerId: string, itemId: string, status: string, code: string, lease: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE rumo_finance_connections SET status=$3,last_error_code=$4,sync_lease_until=NULL,sync_lease_token=NULL,updated_at=now() WHERE owner_id=$1 AND provider_item_id=$2 AND sync_lease_token=$5 AND sync_lease_until>now() RETURNING id',
      [ownerId, itemId, status, code, lease],
    );
  }
  saveSettings(
    userId: string,
    revision: number,
    payload: string,
    enabled: boolean,
    syncEnabled: boolean,
    interval: number,
    webhookEnabled: boolean,
    autonomy: string,
  ) {
    return this.db.query<Record<string, unknown>>(
      `INSERT INTO rumo_finance_settings(owner_id,revision,payload_ciphertext,enabled,sync_enabled,sync_interval_seconds,webhook_enabled,autonomy)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(owner_id) DO UPDATE SET revision=$2,payload_ciphertext=$3,enabled=$4,sync_enabled=$5,sync_interval_seconds=$6,webhook_enabled=$7,autonomy=$8,updated_at=now()`,
      [userId, revision, payload, enabled, syncEnabled, interval, webhookEnabled, autonomy],
    );
  }
  testStatus(userId: string, status: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE rumo_finance_settings SET last_test_at=now(),last_test_status=$2,updated_at=now() WHERE owner_id=$1',
      [userId, status],
    );
  }
  scheduled() {
    return this.db.query<SettingsRow>(
      `SELECT owner_id,revision,payload_ciphertext,enabled,sync_enabled,sync_interval_seconds,webhook_enabled,autonomy,last_test_at,last_test_status,updated_at FROM rumo_finance_settings WHERE enabled=true AND sync_enabled=true`,
      [],
    );
  }
  lastSync(owner_id: string, itemId: string) {
    return this.db.one<{ last_success_at: Date | null }>(
      'SELECT last_success_at FROM rumo_finance_connections WHERE owner_id=$1 AND provider_item_id=$2',
      [owner_id, itemId],
    );
  }
  sources(ownerId: string, kinds: string[]) {
    return this.db.query<SourceRow>(
      `SELECT DISTINCT ON (provider_item_id,record_kind,provider_record_id) * FROM rumo_finance_source_versions WHERE owner_id=$1 AND record_kind=ANY($2::text[]) ORDER BY provider_item_id,record_kind,provider_record_id,revision DESC`,
      [ownerId, kinds],
    );
  }
  connections(userId: string) {
    return this.db.query<ConnectionRow>(
      'SELECT id,owner_id,provider_item_id,status,consent_expires_at,last_attempt_at,last_success_at,last_error_code FROM rumo_finance_connections WHERE owner_id=$1 ORDER BY updated_at DESC',
      [userId],
    );
  }
  categories(userId: string) {
    return this.db.query<{ id: string; name_hash: string; name_ciphertext: string }>(
      'SELECT id,name_hash,name_ciphertext FROM rumo_finance_categories WHERE owner_id=$1 ORDER BY created_at',
      [userId],
    );
  }
  entries(userId: string) {
    return this.db.query<{
      id: string;
      entry_date: Date;
      currency: string;
      kind: string;
      category_id: string | null;
      payload_ciphertext: string;
    }>(
      'SELECT id,entry_date,currency,kind,category_id,payload_ciphertext FROM rumo_finance_manual_entries WHERE owner_id=$1 ORDER BY entry_date DESC LIMIT 500',
      [userId],
    );
  }
  budgets(userId: string) {
    return this.db.query<{ id: string; category_id: string | null; payload_ciphertext: string; revision: number }>(
      "SELECT id,category_id,payload_ciphertext,revision FROM rumo_finance_budgets WHERE owner_id=$1 AND status='active' ORDER BY updated_at DESC",
      [userId],
    );
  }
  goals(userId: string) {
    return this.db.query<{ id: string; payload_ciphertext: string; revision: number; status: string }>(
      "SELECT id,payload_ciphertext,revision,status FROM rumo_finance_goals WHERE owner_id=$1 AND status='active' ORDER BY updated_at DESC",
      [userId],
    );
  }
  classifications(userId: string) {
    return this.db.query<{
      provider_item_id: string;
      provider_transaction_id: string;
      category_id: string | null;
      confirmed_by_user: boolean;
      source: string;
    }>(
      'SELECT provider_item_id,provider_transaction_id,category_id,confirmed_by_user,source FROM rumo_finance_classifications WHERE owner_id=$1',
      [userId],
    );
  }
  category(userId: string, nameHash: string, encrypted: string, id: string) {
    return this.db.one<{ id: string }>(
      'INSERT INTO rumo_finance_categories(owner_id,name_hash,name_ciphertext,id) VALUES($1,$2,$3,$4) ON CONFLICT(owner_id,name_hash) DO UPDATE SET name_hash=EXCLUDED.name_hash RETURNING id',
      [userId, nameHash, encrypted, id],
    );
  }
  transaction(userId: string, transactionId: string) {
    return this.db.one<SourceRow>(
      "SELECT * FROM rumo_finance_source_versions WHERE owner_id=$1 AND record_kind='transaction' AND id=$2 AND NOT EXISTS (SELECT 1 FROM rumo_finance_source_versions newer WHERE newer.owner_id=$1 AND newer.record_kind='transaction' AND newer.provider_item_id=rumo_finance_source_versions.provider_item_id AND newer.provider_record_id=rumo_finance_source_versions.provider_record_id AND newer.revision>rumo_finance_source_versions.revision)",
      [userId, transactionId],
    );
  }
  async countCategories(userId: string, ids: string[]) {
    const row = await this.db.one<{ total: number }>(
      'SELECT count(*)::int total FROM rumo_finance_categories WHERE owner_id=$1 AND id=ANY($2::uuid[])',
      [userId, ids],
    );
    return row?.total ?? 0;
  }
  hasCategory(categoryId: string, userId: string) {
    return this.db.one<Record<string, unknown>>('SELECT id FROM rumo_finance_categories WHERE id=$1 AND owner_id=$2', [
      categoryId,
      userId,
    ]);
  }
  classify(
    userId: string,
    itemId: string,
    providerId: string,
    categoryId: string | null,
    note: string | null,
    split: string | null,
  ) {
    return this.db.query<Record<string, unknown>>(
      `INSERT INTO rumo_finance_classifications(owner_id,provider_item_id,provider_transaction_id,category_id,note_ciphertext,split_payload_ciphertext,confirmed_by_user,source)
      VALUES($1,$2,$3,$4,$5,$6,true,'user') ON CONFLICT(owner_id,provider_item_id,provider_transaction_id) DO UPDATE SET category_id=$4,note_ciphertext=$5,split_payload_ciphertext=$6,confirmed_by_user=true,source='user',updated_at=now()`,
      [userId, itemId, providerId, categoryId, note, split],
    );
  }
  ownsCategory(userId: string, categoryId: string) {
    return this.db.one<Record<string, unknown>>('SELECT id FROM rumo_finance_categories WHERE owner_id=$1 AND id=$2', [
      userId,
      categoryId,
    ]);
  }
  addEntry(
    id: string,
    userId: string,
    date: string,
    currency: string,
    kind: string,
    categoryId: string | null,
    payload: string,
  ) {
    return this.db.query<Record<string, unknown>>(
      'INSERT INTO rumo_finance_manual_entries(id,owner_id,entry_date,currency,kind,category_id,payload_ciphertext,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$2)',
      [id, userId, date, currency, kind, categoryId, payload],
    );
  }
  latestBudget(userId: string, categoryId: string | null) {
    return this.db.one<{ id: string; revision: number }>(
      "SELECT id,revision FROM rumo_finance_budgets WHERE owner_id=$1 AND category_id IS NOT DISTINCT FROM $2 AND status='active' ORDER BY revision DESC LIMIT 1",
      [userId, categoryId],
    );
  }
  archiveBudget(id: string, userId: string) {
    return this.db.query<Record<string, unknown>>(
      "UPDATE rumo_finance_budgets SET status='archived',updated_at=now() WHERE id=$1 AND owner_id=$2",
      [id, userId],
    );
  }
  createBudget(id: string, userId: string, categoryId: string | null, payload: string, revision: number) {
    return this.db.query<Record<string, unknown>>(
      'INSERT INTO rumo_finance_budgets(id,owner_id,category_id,payload_ciphertext,revision) VALUES($1,$2,$3,$4,$5)',
      [id, userId, categoryId, payload, revision],
    );
  }
  latestGoal(userId: string) {
    return this.db.one<{ revision: number }>(
      "SELECT revision FROM rumo_finance_goals WHERE owner_id=$1 AND status='active' ORDER BY revision DESC LIMIT 1",
      [userId],
    );
  }
  createGoal(id: string, userId: string, payload: string, revision: number) {
    return this.db.query<Record<string, unknown>>(
      'INSERT INTO rumo_finance_goals(id,owner_id,payload_ciphertext,revision) VALUES($1,$2,$3,$4)',
      [id, userId, payload, revision],
    );
  }
  contextKnowledge(userId: string) {
    return this.db.query<{
      id: string;
      knowledge_key: string;
      revision: number;
      source: string;
      confidence: string | null;
      value_ciphertext: string;
      valid_from: Date;
      valid_until: Date | null;
    }>(
      'SELECT id,knowledge_key,revision,source,confidence,value_ciphertext,valid_from,valid_until FROM rumo_finance_knowledge WHERE owner_id=$1 AND (valid_until IS NULL OR valid_until>now()) AND NOT EXISTS (SELECT 1 FROM rumo_finance_knowledge newer WHERE newer.owner_id=$1 AND newer.knowledge_key=rumo_finance_knowledge.knowledge_key AND newer.revision>rumo_finance_knowledge.revision) ORDER BY knowledge_key LIMIT 50',
      [userId],
    );
  }
  knowledge(userId: string) {
    return this.db.query<{
      id: string;
      knowledge_key: string;
      revision: number;
      source: string;
      confidence: string | null;
      value_ciphertext: string;
      valid_from: Date;
      valid_until: Date | null;
    }>(
      'SELECT id,knowledge_key,revision,source,confidence,value_ciphertext,valid_from,valid_until FROM rumo_finance_knowledge WHERE owner_id=$1 ORDER BY knowledge_key,revision DESC LIMIT 200',
      [userId],
    );
  }
  webhookSettings() {
    return this.db.query<SettingsRow>(
      'SELECT owner_id,revision,payload_ciphertext,enabled,sync_enabled,sync_interval_seconds,webhook_enabled,autonomy,last_test_at,last_test_status,updated_at FROM rumo_finance_settings WHERE enabled=true AND webhook_enabled=true',
      [],
    );
  }
  connection(owner_id: string, itemId: string) {
    return this.db.one<ConnectionRow>(
      'SELECT id,owner_id,provider_item_id,status,consent_expires_at,last_attempt_at,last_success_at,last_error_code FROM rumo_finance_connections WHERE owner_id=$1 AND provider_item_id=$2',
      [owner_id, itemId],
    );
  }
  enqueue(id: string, ownerId: string, eventId: string, itemId: string, eventType: string, payload: string) {
    return this.db.query<Record<string, unknown>>(
      'INSERT INTO rumo_finance_events(id,owner_id,provider_event_id,provider_item_id,event_type,payload_ciphertext) VALUES($1,$2,$3,$4,$5,$6)',
      [id, ownerId, eventId, itemId, eventType, payload],
    );
  }
  claimEvents() {
    return this.db.query<{
      id: string;
      owner_id: string;
      provider_item_id: string;
      event_type: string;
      payload_ciphertext: string;
      attempt_count: number;
    }>(
      `WITH queue AS (SELECT id FROM rumo_finance_events WHERE state IN ('queued','failed') AND attempt_count<8 ORDER BY received_at FOR UPDATE SKIP LOCKED LIMIT 10) UPDATE rumo_finance_events e SET state='processing',attempt_count=attempt_count+1 FROM queue WHERE e.id=queue.id RETURNING e.id,e.owner_id,e.provider_item_id,e.event_type,e.payload_ciphertext,e.attempt_count`,
      [],
    );
  }
  markDeleted(owner_id: string, provider_item_id: string) {
    return this.db.query<Record<string, unknown>>(
      "UPDATE rumo_finance_connections SET status='deleted',sync_lease_token=NULL,sync_lease_until=NULL,updated_at=now() WHERE owner_id=$1 AND provider_item_id=$2",
      [owner_id, provider_item_id],
    );
  }
  completeEvent(id: string, owner_id: string) {
    return this.db.query<Record<string, unknown>>(
      "UPDATE rumo_finance_events SET state='processed',processed_at=now(),last_error_code=NULL WHERE id=$1 AND owner_id=$2 AND state='processing'",
      [id, owner_id],
    );
  }
  failEvent(id: string, code: string, ownerId: string) {
    return this.db.query<Record<string, unknown>>(
      "UPDATE rumo_finance_events SET state='failed',last_error_code=$2 WHERE id=$1 AND owner_id=$3 AND state='processing'",
      [id, code, ownerId],
    );
  }
  events(userId: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT id,provider_event_id,event_type,state,attempt_count,last_error_code,received_at,processed_at FROM rumo_finance_events WHERE owner_id=$1 ORDER BY received_at DESC LIMIT 100',
      [userId],
    );
  }
  retry(eventId: string, userId: string) {
    return this.db.query<Record<string, unknown>>(
      "UPDATE rumo_finance_events SET state='queued',attempt_count=0,last_error_code=NULL WHERE id=$1 AND owner_id=$2 AND state='failed' RETURNING id",
      [eventId, userId],
    );
  }
}
