import type { PluginRegistryApplication } from '../application/plugin-registry';
import type { ComponentImpactPolicy } from '../plugins/card-impact-policy';
export type LayoutRegistry = Pick<
  PluginRegistryApplication,
  'getById' | 'list' | 'catalog' | 'selection' | 'isEnabled'
>;
export type CatalogPlugin = {
  id: string;
  name: string;
  version: string;
  parentPlugin?: string | null;
  compatibilityOnly?: boolean;
  productRuntime?: string | null;
};
export type LayoutData = Record<string, Record<string, string>>;
export type StoredLayout = { plugin_ids: string[]; data: LayoutData; card_type_id: string | null };
export type ImpactRow = {
  card_id: string;
  impact_revision: number;
  component_ids: string[];
  core_affected: boolean;
  core_version: string | null;
  plugin_ids: string[];
  plugin_versions: Record<string, string>;
  plugin_metadata?: Record<
    string,
    { name: string; parentPlugin: string | null; compatibilityOnly?: boolean; productRuntime?: string | null }
  >;
  classification_source: 'manual' | 'ai' | 'deterministic';
  rationale: string | null;
  confidence: number | null;
  provenance?: Record<string, unknown>;
  review_required?: boolean;
};
export type ImpactWrite = {
  card: string;
  components: string[];
  core: boolean;
  version: string | null;
  plugins: string[];
  versions: Record<string, string>;
  metadata: Record<string, unknown>;
  rationale: string | null;
  user: string;
  expected?: number;
};
export interface LayoutStore {
  facets(card: string): Promise<Record<string, { revision: number; empty: boolean; legacy_pending: boolean; content: unknown }>>;
  setFacet(card: string, user: string, facet: string, body: Record<string, unknown>): Promise<unknown>;
  vault(card: string): Promise<unknown>;
  layout(card: string): Promise<StoredLayout | null>;
  active(card: string): Promise<unknown>;
  update(card: string, plugin: string, body: Record<string, unknown>): Promise<unknown>;
  type(card: string): Promise<{ card_type_id: string | null } | null>;
  select(card: string, ids: string[]): Promise<unknown>;
  current(card: string): Promise<Record<string, unknown> | null>;
  history(card: string): Promise<Record<string, unknown>[]>;
  environment?(card: string): Promise<{ environment: string | null } | null>;
  write(input: ImpactWrite): Promise<boolean>;
  suggest(input: ImpactWrite): Promise<boolean>;
  layouts(ids: unknown[]): Promise<(StoredLayout & { card_id: string })[]>;
  impacts(ids: unknown[]): Promise<ImpactRow[]>;
}
export interface LayoutHost {
  registry: LayoutRegistry;
  policy: ComponentImpactPolicy;
  coreVersion: string;
  cardBoard(card: string, user: string, options?: { allowArchivedHistory: boolean }): Promise<string>;
  mayWrite(board: string, user: string): Promise<boolean>;
  notify(board: string, event: string): void;
  error(message: string, status: number): Error;
  catalog?(user: string): Promise<CatalogPlugin[]>;
  includeTypes: boolean;
  blockedMessage: string;
}

export const CARD_EXECUTION_GUARD = Symbol('CARD_EXECUTION_GUARD');
export interface CardExecutionGuard {
  assertExecutionAllowed(card: string, user: string): Promise<void>;
}
