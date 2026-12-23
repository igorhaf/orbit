import type { MigrationRow, AuditRow, Classification } from '../domain/card-migration';
export interface Inventory {
  board(id: string): Promise<boolean>;
  rows(board: string | null): Promise<MigrationRow[]>;
  events(ids: string[]): Promise<AuditRow[]>;
}
export interface MigrationTransaction extends Inventory {
  audited(row: MigrationRow, hash: string, entry: Classification, actor: string): Promise<void>;
  classify(id: string, typeId: string, manual: boolean): Promise<void>;
  resolve(row: MigrationRow, hash: string, typeId: string, actor: string): Promise<void>;
}
export interface MigrationStore extends Inventory {
  transaction<T>(operation: (tx: MigrationTransaction) => Promise<T>): Promise<T>;
}
export interface MigrationHost {
  enabled(): Set<string>;
  root(actor: string): Promise<boolean>;
  audit(actor: string, summary: string): Promise<unknown>;
  gateway(payload: Record<string, unknown>): Promise<unknown>;
}
