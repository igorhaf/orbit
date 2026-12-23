import type { Unit } from '../domain/clinic-units';
export interface UnitAccess {
  isRootForAuthorization(actor: string): Promise<boolean>;
  roles(): Promise<{ id: string; name: string }[]>;
  revoke(actor: string): void;
  audit(actor: string, action: string, target: string, scope?: { type: 'workspace'; id: string }): Promise<unknown>;
}
export interface UnitTransaction {
  unit(id: string): Promise<Unit | undefined>;
  matrix(): Promise<Unit | undefined>;
  target(id: string): Promise<{ is_root: boolean; disabled: boolean } | undefined>;
  roles(ids: string[]): Promise<{ id: string }[]>;
  assign(unit: string, user: string, roles: string[]): Promise<void>;
  remove(unit: string, user: string): Promise<void>;
  create(actor: string, name: string): Promise<Unit>;
  activeCount(): Promise<number>;
  update(id: string, name: string | null, enabled?: boolean): Promise<Unit>;
  grants(id: string): Promise<number>;
  hasLinks(id: string): Promise<boolean>;
  replace(actor: string, current: string, target: string): Promise<number>;
}
export interface UnitStore {
  visible(actor: string, root: boolean): Promise<[{ active_unit_count: number } | null, Unit[]]>;
  list(): Promise<Unit[]>;
  owner(unit: string): Promise<{ owner_id: string } | null>;
  members(unit: string, owner: string): Promise<Record<string, unknown>[]>;
  available(): Promise<Record<string, unknown>[]>;
  active(): Promise<{ id: string }[]>;
  authorized(unit: string, actor: string): Promise<unknown>;
  transaction<T>(lockUnits: boolean, work: (tx: UnitTransaction) => Promise<T>): Promise<T>;
}
