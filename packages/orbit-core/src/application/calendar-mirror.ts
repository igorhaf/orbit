import type { MirrorStore, MirrorSession } from '../ports/calendar-mirror';
import {
  calendarItem,
  mirrorAction,
  type EventRow,
  type MirrorEvent,
  type MirrorSource,
} from '../domain/calendar-mirror';
async function reflect(session: MirrorSession, row: EventRow) {
  const action = mirrorAction(row, session.settings);
  if (!action) return;
  if (action.kind === 'update') return session.update(row, action);
  const existing = action.series ? await session.findSeries(action.series) : undefined;
  const card = existing ?? (await session.create(row, action.list, action.board));
  await session.link(row, card);
  row.card_id = card;
}
export class CalendarMirror {
  constructor(private readonly store: MirrorStore) {}
  save(source: MirrorSource, event: MirrorEvent) {
    return this.store.transaction(source, async (session) => {
      const { row, changed } = await session.save(event);
      if (changed) await reflect(session, row);
      return calendarItem(row);
    });
  }
  cancel(source: MirrorSource, id: string, etag: string | null, operationId?: string) {
    return this.store.transaction(source, async (session) => {
      const row = await session.cancel(id, etag);
      if (row && !operationId) await reflect(session, row);
      return row ? calendarItem(row) : null;
    });
  }
  remove(source: MirrorSource, id: string, operationId: string) {
    return this.store.transaction(source, async (session) => {
      const row = await session.remove(id, operationId);
      if (row) await reflect(session, row);
    });
  }
  reconcile(source: MirrorSource, start: Date, end: Date, seen: string[]) {
    return this.store.transaction(source, async (session) => {
      for (const row of await session.missing(start, end, seen)) await reflect(session, row);
    });
  }
}
