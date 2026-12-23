import type { CalendarItem } from '../calendar/types';
export type MirrorSource = { id: string; owner_id: string; connection_id: string };
export type MirrorEvent = {
  id: string;
  title: string;
  description: string;
  start: Date;
  end: Date;
  allDay: boolean;
  zone: string | null;
  location?: string;
  recurrence: unknown[];
  attendees: unknown[];
  conference: unknown;
  status: string;
  url?: string;
  etag: string | null;
  series?: string;
  occurrence?: string;
  updated?: string;
  operationId?: string;
  metadata: Record<string, unknown>;
  resourceMetadata: Record<string, unknown>;
};
export type EventRow = Record<string, unknown>;
export function mirrorAction(item: EventRow, settings: EventRow) {
  if (item.card_id) {
    if (!settings.update_linked_cards) return null;
    const fields = settings.field_mapping as Record<string, boolean> | undefined;
    return {
      kind: 'update' as const,
      title: fields?.title !== false,
      description: fields?.description !== false,
      archive: Boolean(settings.archive_cancelled_cards),
    };
  }
  if (!settings.auto_create_cards || !settings.target_list_id || item.status === 'cancelled') return null;
  return {
    kind: 'link' as const,
    list: String(settings.target_list_id),
    board: settings.target_board_id ? String(settings.target_board_id) : null,
    series: settings.recurring_strategy === 'series' ? String(item.series_external_id || item.external_id) : null,
  };
}
export function calendarItem(row: EventRow): CalendarItem {
  return {
    id: String(row.id),
    sourceId: String(row.source_id),
    resourceType: 'event',
    title: String(row.title),
    description: row.description as string | null,
    start: new Date(row.start_at as string).toISOString(),
    end: row.end_at ? new Date(row.end_at as string).toISOString() : null,
    allDay: Boolean(row.all_day),
    timeZone: row.time_zone as string | null,
    location: row.location as string | null,
    externalResourceId: row.external_resource_id as string | null,
    cardId: row.card_id as string | null,
    cardUrlToken: row.card_url_token as string | null,
    externalUrl: row.external_url as string | null,
    status: String(row.status || 'confirmed'),
    recurrence: row.recurrence as unknown[],
    attendees: row.attendees as unknown[],
    conference: row.conference,
    metadata: (row.metadata || {}) as Record<string, unknown>,
  };
}
