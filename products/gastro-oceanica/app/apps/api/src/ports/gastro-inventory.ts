import type { ProductState, InventoryDirection, Reject } from '../domain/gastro-inventory';
export type Row = Record<string, unknown>;
export type Movement = Row & { id: string; request_hash: string };
export type Fields = { code: string | null; name: string; unit: string; minimum: number; tracksLots: boolean };
export interface InventoryContext {
  id(value: string): unknown;
  enabled(): boolean;
  require(user: string, write: boolean, workspaceId: string): Promise<unknown>;
  audit(user: string, action: string, target: string): Promise<unknown>;
  fingerprint(value: Row): string;
  fail: Reject;
}
export interface InventoryStore {
  active(workspaceId: string): Promise<boolean>;
  owner(productId: string): Promise<{ workspace_id: string } | null>;
  products(workspaceId: string, availability: string, expiry: string, search: string): Promise<Row[]>;
  create(workspaceId: string, fields: Fields, user: string): Promise<Row | null>;
  lots(productId: string): Promise<Row[]>;
  movements(workspaceId: string, direction: string, limit: number): Promise<Row[]>;
  transaction<T>(run: (tx: InventoryTransaction) => Promise<T>): Promise<T>;
}
export interface InventoryTransaction {
  lockProduct(productId: string, workspaceId: string): Promise<ProductState | undefined>;
  history(productId: string): Promise<boolean>;
  update(productId: string, fields: Fields, user: string): Promise<Row>;
  archive(productId: string, user: string): Promise<void>;
  lockOperation(workspaceId: string, key: string): Promise<Movement | undefined>;
  lockLot(productId: string, lotCode: string): Promise<{ id: string; expires_on: string | null } | undefined>;
  createLot(productId: string, lotCode: string, expiresOn: string | null): Promise<string>;
  lockExitLot(productId: string, lotId: string): Promise<{ current_balance: number } | undefined>;
  adjustLot(lotId: string, delta: number): Promise<void>;
  record(data: {
    workspaceId: string;
    productId: string;
    lotId: string | null;
    direction: InventoryDirection;
    quantity: number;
    product: ProductState;
    operationKey: string;
    requestHash: string;
    user: string;
  }): Promise<Movement>;
}
