import type { FinanceProviderClient } from '../plugins/finance-provider.contract';
export type FinanceCredentials = {
  clientId: string;
  clientSecret: string;
  itemIds: string[];
  webhookSigningSecret?: string;
  webhookHeaderSecret?: string;
};
export type SettingsRow = {
  owner_id: string;
  revision: number;
  payload_ciphertext: string;
  enabled: boolean;
  sync_enabled: boolean;
  sync_interval_seconds: number;
  webhook_enabled: boolean;
  autonomy: 'confirm' | 'low_risk';
  last_test_at: Date | null;
  last_test_status: string | null;
  updated_at: Date;
};
export type ConnectionRow = {
  id: string;
  owner_id: string;
  provider_item_id: string;
  status: string;
  consent_expires_at: Date | null;
  last_attempt_at: Date | null;
  last_success_at: Date | null;
  last_error_code: string | null;
};
export type SourceRow = {
  id: string;
  owner_id: string;
  connection_id: string;
  provider_item_id: string;
  record_kind: string;
  provider_record_id: string;
  account_ref: string | null;
  record_date: Date | null;
  currency: string | null;
  direction: string | null;
  revision: number;
  source_hash: string;
  payload_ciphertext: string;
  deleted: boolean;
  created_at: Date;
};

export type Invalid = (message: string, status?: number) => never;
export type Field = { pluginId: string; kind: string; recordId: string; revision: number; path: string };
export interface FinanceAccess {
  isProfileSimulation(user: string): boolean;
  require(id: string, permission: string): Promise<unknown>;
  audit(user: string, action: string, key: string, target: { type: string; id: string }): Promise<unknown>;
}
export interface FinanceRuntime {
  invalid: Invalid;
  provider(credentials: FinanceCredentials): FinanceProviderClient;
  providerError(status: number, code: string): Error;
  errorCode(error: unknown, fallback: string): string;
  open<T>(ciphertext: string, field: Field): T;
  seal(value: unknown, field: Field): string;
  uuid(): string;
  digest(value: string): string;
  verify(bytes: Buffer, signature: string, key: string): boolean;
  match(actual: string, expected: string): boolean;
  env: Readonly<
    Partial<
      Record<
        | 'PLUGGY_BASE_URL'
        | 'PLUGGY_CLIENT_ID'
        | 'PLUGGY_CLIENT_SECRET'
        | 'PLUGGY_ENABLED'
        | 'PLUGGY_INITIAL_DATE_FROM'
        | 'PLUGGY_SYNC_ENABLED'
        | 'PLUGGY_SYNC_INTERVAL'
        | 'PLUGGY_WEBHOOK_ENABLED'
        | 'PLUGGY_WEBHOOK_HEADER_SECRET'
        | 'PLUGGY_WEBHOOK_SECRET'
        | 'PLUGGY_WEBHOOK_URL',
        string
      >
    >
  >;
}
export interface FinanceStore {
  declareKnowledge(
    userId: string,
    key: string,
    value: string,
    confidence: number | null,
    validUntil: string | null,
  ): Promise<{ id: string; revision: number }>;
  erase(userId: string): Promise<void>;

  settings(userId: string): Promise<SettingsRow | null>;
  updateConnection(
    ownerId: string,
    provider: string,
    itemId: string,
    expires: unknown,
    metadata: string | null,
    status: string | null,
    lease: string,
  ): Promise<ConnectionRow | null>;
  latestVersion(
    ownerId: string,
    itemId: string,
    kind: string,
    id: string,
  ): Promise<{ id: string; revision: number; source_hash: string } | null>;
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
  ): Promise<Record<string, unknown>[]>;
  transactions(
    ownerId: string,
    itemId: string,
    id: string,
  ): Promise<
    { provider_record_id: string; record_date: Date | null; currency: string | null; direction: string | null }[]
  >;
  accounts(ownerId: string, itemId: string): Promise<{ provider_record_id: string; currency: string | null }[]>;
  finishSync(connectionId: string, ownerId: string, status: string, lease: string): Promise<Record<string, unknown>[]>;
  claimSync(ownerId: string, PROVIDER: string, itemId: string, lease: string): Promise<{ id: string }[]>;
  failSync(
    ownerId: string,
    itemId: string,
    status: string,
    code: string,
    lease: string,
  ): Promise<Record<string, unknown>[]>;
  saveSettings(
    userId: string,
    revision: number,
    payload: string,
    enabled: boolean,
    syncEnabled: boolean,
    interval: number,
    webhookEnabled: boolean,
    autonomy: string,
  ): Promise<Record<string, unknown>[]>;
  testStatus(userId: string, status: string): Promise<Record<string, unknown>[]>;
  scheduled(): Promise<SettingsRow[]>;
  lastSync(owner_id: string, itemId: string): Promise<{ last_success_at: Date | null } | null>;
  sources(ownerId: string, kinds: string[]): Promise<SourceRow[]>;
  connections(userId: string): Promise<ConnectionRow[]>;
  categories(userId: string): Promise<{ id: string; name_hash: string; name_ciphertext: string }[]>;
  entries(userId: string): Promise<
    {
      id: string;
      entry_date: Date;
      currency: string;
      kind: string;
      category_id: string | null;
      payload_ciphertext: string;
    }[]
  >;
  budgets(
    userId: string,
  ): Promise<{ id: string; category_id: string | null; payload_ciphertext: string; revision: number }[]>;
  goals(userId: string): Promise<{ id: string; payload_ciphertext: string; revision: number; status: string }[]>;
  classifications(userId: string): Promise<
    {
      provider_item_id: string;
      provider_transaction_id: string;
      category_id: string | null;
      confirmed_by_user: boolean;
      source: string;
    }[]
  >;
  category(userId: string, nameHash: string, encrypted: string, id: string): Promise<{ id: string } | null>;
  transaction(userId: string, transactionId: string): Promise<SourceRow | null>;
  countCategories(userId: string, ids: string[]): Promise<number>;
  hasCategory(categoryId: string, userId: string): Promise<Record<string, unknown> | null>;
  classify(
    userId: string,
    itemId: string,
    providerId: string,
    categoryId: string | null,
    note: string | null,
    split: string | null,
  ): Promise<Record<string, unknown>[]>;
  ownsCategory(userId: string, categoryId: string): Promise<Record<string, unknown> | null>;
  addEntry(
    id: string,
    userId: string,
    date: string,
    currency: string,
    kind: string,
    categoryId: string | null,
    payload: string,
  ): Promise<Record<string, unknown>[]>;
  latestBudget(userId: string, categoryId: string | null): Promise<{ id: string; revision: number } | null>;
  archiveBudget(id: string, userId: string): Promise<Record<string, unknown>[]>;
  createBudget(
    id: string,
    userId: string,
    categoryId: string | null,
    payload: string,
    revision: number,
  ): Promise<Record<string, unknown>[]>;
  latestGoal(userId: string): Promise<{ revision: number } | null>;
  createGoal(id: string, userId: string, payload: string, revision: number): Promise<Record<string, unknown>[]>;
  contextKnowledge(userId: string): Promise<
    {
      id: string;
      knowledge_key: string;
      revision: number;
      source: string;
      confidence: string | null;
      value_ciphertext: string;
      valid_from: Date;
      valid_until: Date | null;
    }[]
  >;
  knowledge(userId: string): Promise<
    {
      id: string;
      knowledge_key: string;
      revision: number;
      source: string;
      confidence: string | null;
      value_ciphertext: string;
      valid_from: Date;
      valid_until: Date | null;
    }[]
  >;
  webhookSettings(): Promise<SettingsRow[]>;
  connection(owner_id: string, itemId: string): Promise<ConnectionRow | null>;
  enqueue(
    id: string,
    ownerId: string,
    eventId: string,
    itemId: string,
    eventType: string,
    payload: string,
  ): Promise<Record<string, unknown>[]>;
  claimEvents(): Promise<
    {
      id: string;
      owner_id: string;
      provider_item_id: string;
      event_type: string;
      payload_ciphertext: string;
      attempt_count: number;
    }[]
  >;
  markDeleted(owner_id: string, provider_item_id: string): Promise<Record<string, unknown>[]>;
  completeEvent(id: string, owner_id: string): Promise<Record<string, unknown>[]>;
  failEvent(id: string, code: string, ownerId: string): Promise<Record<string, unknown>[]>;
  events(userId: string): Promise<Record<string, unknown>[]>;
  retry(eventId: string, userId: string): Promise<Record<string, unknown>[]>;
}
