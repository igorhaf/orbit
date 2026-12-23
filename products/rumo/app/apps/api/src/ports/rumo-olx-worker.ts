export type OperationKind = 'publish' | 'update' | 'sync';
export type OperationState =
  | 'queued'
  | 'running'
  | 'awaiting_confirmation'
  | 'intervention'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'inconclusive';
export type ClaimedOperation = {
  id: string;
  owner_id: string;
  listing_id: string;
  kind: OperationKind;
  state: 'running';
  attempts: number;
  lease_id: string;
  lease_until: Date;
};
export type Listing = {
  id: string;
  product_id: string;
  title: string;
  description: string;
  price_cents: number | null;
  external_category: string | null;
  external_attributes: Record<string, unknown> | string | null;
  selected_image_ids: string[];
  local_state: string;
  external_state: string | null;
  external_id: string | null;
  external_url: string | null;
  availability: string;
};
export type AdapterResult =
  | { state: 'published'; externalId: string; url: string }
  | {
      state: 'synchronized';
      externalId: string;
      url: string;
      snapshot: { title: string; description: string | null; priceCents: number | null; availability: string | null };
    }
  | { state: 'awaiting_confirmation'; correlationId: string }
  | { state: 'intervention'; errorCode: string }
  | { state: 'failed'; errorCode: string }
  | { state: 'inconclusive'; errorCode: string };
/**
 * The adapter owns isolated browser/network policy, validates session and determines
 * whether an external action was actually sent. It must not log session contents.
 * Success of submission is not success of publication. The adapter may only return
 * an import correlation for a later independently verified reconciliation.
 */
export interface OlxOperationAdapter {
  execute(input: {
    operation: ClaimedOperation;
    listing: Listing;
    session: Record<string, unknown>;
  }): Promise<AdapterResult>;
}

export interface OlxWorkerStore {
  enqueueScheduledSyncs(): Promise<void>;
  listing(operation: ClaimedOperation): Promise<Listing | null>;
  session(
    owner: string,
  ): Promise<{ state: 'valid'; value: Record<string, unknown> } | { state: 'unavailable' | 'required' }>;
}
export interface OlxWorkerLedger {
  recoverExpired(): Promise<unknown>;
  claim(): Promise<ClaimedOperation | null>;
  workerResult(
    id: string,
    lease: string,
    state: 'awaiting_confirmation' | 'intervention' | 'failed' | 'inconclusive',
    errorCode?: string,
    correlationId?: string,
  ): Promise<unknown>;
  workerPublished(operation: ClaimedOperation, externalId: string, url: string): Promise<unknown>;
  workerListingNotFound(operation: ClaimedOperation): Promise<unknown>;
  workerSynchronized(
    operation: ClaimedOperation,
    externalId: string,
    url: string,
    snapshot: Extract<AdapterResult, { state: 'synchronized' }>['snapshot'],
  ): Promise<{ sync_state: string }>;
}
export interface OlxWorkerNotifications {
  publish(
    plugin: string,
    owner: string,
    event: { kind: string; title: string; body: string; targetUrl: string },
  ): Promise<unknown>;
}
