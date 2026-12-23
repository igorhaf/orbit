import type { MirrorSource, MirrorEvent, EventRow, mirrorAction } from '../domain/calendar-mirror';
export interface MirrorSession {
  settings: EventRow;
  save(event: MirrorEvent): Promise<{ row: EventRow; changed: boolean }>;
  cancel(externalId: string, etag: string | null): Promise<EventRow | undefined>;
  remove(itemId: string, operationId: string): Promise<EventRow | undefined>;
  missing(start: Date, end: Date, seen: string[]): Promise<EventRow[]>;
  update(row: EventRow, action: Extract<ReturnType<typeof mirrorAction>, { kind: 'update' }>): Promise<void>;
  findSeries(series: string): Promise<string | undefined>;
  create(row: EventRow, list: string, board: string | null): Promise<string>;
  link(row: EventRow, card: string): Promise<void>;
}
export interface MirrorStore {
  transaction<T>(source: MirrorSource, work: (session: MirrorSession) => Promise<T>): Promise<T>;
}
