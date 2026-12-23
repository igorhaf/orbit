import { CalendarMirror } from '../application/calendar-mirror';
import { PostgresMirror } from '../infrastructure/calendar-mirror';
import { calendarItem } from '../domain/calendar-mirror';
import { HttpException, Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Db } from '../db';
import {
  Availability,
  AvailabilityRequest,
  CalendarMutation,
  CalendarSource,
  CalendarSourceProvider,
} from '../calendar/types';
import { MicrosoftConnection, MicrosoftGraphClient, MicrosoftGraphError } from '../calendar/microsoft-graph';
import { MicrosoftGraphSubscriptionManager } from '../calendar/microsoft-subscriptions';
import { graphDateTime, graphLocalToDate, microsoftTimeZone, orbitTimeZone } from '../calendar/microsoft-timezones';
import type { Source } from '../ports/calendar-provider';
import { CalendarProviderRepository } from '../infrastructure/calendar-provider';
type GraphCalendar = {
  id: string;
  name?: string;
  color?: string;
  hexColor?: string;
  canEdit?: boolean;
  canShare?: boolean;
  canViewPrivateItems?: boolean;
  isDefaultCalendar?: boolean;
  isRemovable?: boolean;
  owner?: { name?: string; address?: string };
  changeKey?: string;
};
type GraphEvent = {
  id: string;
  subject?: string;
  body?: { content?: string; contentType?: string };
  bodyPreview?: string;
  start?: { dateTime?: string; timeZone?: string };
  end?: { dateTime?: string; timeZone?: string };
  isAllDay?: boolean;
  isCancelled?: boolean;
  location?: { displayName?: string };
  locations?: unknown[];
  attendees?: Array<{
    emailAddress?: { address?: string; name?: string };
    status?: unknown;
    type?: string;
  }>;
  organizer?: { emailAddress?: { address?: string; name?: string } };
  recurrence?: unknown;
  seriesMasterId?: string;
  type?: string;
  webLink?: string;
  changeKey?: string;
  lastModifiedDateTime?: string;
  showAs?: string;
  sensitivity?: string;
  categories?: string[];
  responseStatus?: unknown;
  isOnlineMeeting?: boolean;
  onlineMeetingProvider?: string;
  onlineMeeting?: { joinUrl?: string; conferenceId?: string; tollNumber?: string };
  onlineMeetingUrl?: string;
  transactionId?: string;
  '@odata.etag'?: string;
  '@removed'?: { reason?: string };
};
type GraphPage<T> = {
  value?: T[];
  '@odata.nextLink'?: string;
  '@odata.deltaLink'?: string;
};

const bad = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
const outlookColors: Record<string, string> = {
  lightBlue: '#3b82f6',
  lightGreen: '#22c55e',
  lightOrange: '#f97316',
  lightGray: '#64748b',
  lightYellow: '#eab308',
  lightTeal: '#14b8a6',
  lightPink: '#ec4899',
  lightBrown: '#92400e',
  lightRed: '#ef4444',
  maxColor: '#6366f1',
  auto: '#6366f1',
};

@Injectable()
export class OutlookCalendarPlugin implements CalendarSourceProvider, OnModuleInit, OnModuleDestroy {
  readonly id = 'outlook_calendar';
  readonly name = 'Outlook Calendar';
  readonly connectOptions = [
    { id: 'calendar', label: 'Conectar calendário Microsoft' },
    { id: 'teams', label: 'Ativar reuniões Teams' },
    { id: 'mail', label: 'Ativar Outlook Mail' },
  ];
  private syncing = new Set<string>();
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    @Inject(Db) private db: Db,
    @Inject(MicrosoftGraphClient) private graph: MicrosoftGraphClient,
    @Inject(MicrosoftGraphSubscriptionManager)
    private subscriptions: MicrosoftGraphSubscriptionManager,
  ) {}

  onModuleInit() {
    if (process.env.ORBIT_ENV === 'development' && process.env.ORBIT_ALLOW_EXTERNAL_AUTOMATION !== 'true') return;
    this.timer = setInterval(() => void this.maintenance(), 15 * 60_000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  getConnectUrl(ownerId: string, option?: string) {
    return this.graph.oauthUrl(ownerId, option === 'teams' ? 'teams' : option === 'mail' ? 'mail' : 'calendar');
  }
  connections(ownerId: string) {
    return this.graph.connections(ownerId);
  }

  async discover(ownerId: string, connectionId: string) {
    const connection = await this.graph.connection(connectionId, ownerId);
    let next: string | undefined = 'me/calendars?$top=100';
    const calendars: GraphCalendar[] = [];
    while (next) {
      const page: GraphPage<GraphCalendar> = await this.graph.request<GraphPage<GraphCalendar>>(connection, next);
      calendars.push(...(page.value || []));
      next = page['@odata.nextLink'];
    }
    const seen: string[] = [];
    for (const calendar of calendars) {
      if (!calendar.id) continue;
      seen.push(calendar.id);
      const existing = await this.store.selection([ownerId, this.id, connectionId, calendar.id]);
      await this.store.upsertOutlookSource([
        ownerId,
        this.id,
        connectionId,
        calendar.id,
        calendar.name || 'Calendário',
        calendar.hexColor || outlookColors[calendar.color || 'auto'],
        calendar.canEdit ? 'writer' : 'reader',
        Boolean(calendar.isDefaultCalendar),
        existing?.selected ?? Boolean(calendar.isDefaultCalendar),
        JSON.stringify({
          read: true,
          write: Boolean(calendar.canEdit),
          share: Boolean(calendar.canShare),
          viewPrivate: Boolean(calendar.canViewPrivateItems),
        }),
        JSON.stringify({
          owner: calendar.owner,
          outlookColor: calendar.color,
          removable: calendar.isRemovable,
          changeKey: calendar.changeKey,
        }),
      ]);
    }
    await this.store.hideMissing([ownerId, this.id, connectionId, seen]);
    await this.store.discovery([connectionId, JSON.stringify({ lastDiscoveryAt: new Date().toISOString() })]);
    return this.listSources(ownerId, connectionId);
  }

  async listSources(ownerId: string, connectionId?: string) {
    const connections = connectionId
      ? await this.store.microsoftConnection<MicrosoftConnection>([connectionId, ownerId])
      : await this.store.microsoftConnections<MicrosoftConnection>([ownerId]);
    for (const connection of connections) {
      const last = Date.parse(String(connection.metadata?.lastDiscoveryAt || ''));
      if (!Number.isFinite(last) || last < Date.now() - 6 * 3600_000)
        await this.discover(ownerId, connection.id).catch(() => undefined);
    }
    const rows = await this.store.outlookSources(connectionId ? [ownerId, this.id, connectionId] : [ownerId, this.id]);
    return rows.map((row) => this.toSource(row));
  }

  private toSource(row: Record<string, unknown>): CalendarSource {
    return {
      id: String(row.id),
      providerId: this.id,
      connectionId: String(row.connection_id),
      externalId: String(row.external_id),
      name: String(row.name),
      timeZone: row.time_zone as string | null,
      color: row.color as string | null,
      accessRole: row.access_role as string | null,
      primary: Boolean(row.is_primary),
      selected: Boolean(row.selected),
      visible: Boolean(row.visible),
      isDefault: Boolean(row.is_default),
      capabilities: (row.capabilities || {}) as Record<string, boolean>,
      metadata: (row.metadata || {}) as Record<string, unknown>,
    };
  }

  private conference(event: GraphEvent) {
    const joinUrl = event.onlineMeeting?.joinUrl || event.onlineMeetingUrl;
    return event.isOnlineMeeting || joinUrl
      ? {
          provider: 'microsoft_teams',
          joinUrl,
          conferenceId: event.onlineMeeting?.conferenceId,
          tollNumber: event.onlineMeeting?.tollNumber,
        }
      : null;
  }
  private dates(event: GraphEvent, source: Source) {
    if (!event.start?.dateTime) return null;
    const allDay = Boolean(event.isAllDay);
    const zone = orbitTimeZone(event.start.timeZone || source.time_zone);
    return {
      start: graphLocalToDate(event.start.dateTime, event.start.timeZone, allDay),
      end: event.end?.dateTime
        ? graphLocalToDate(event.end.dateTime, event.end.timeZone, allDay)
        : graphLocalToDate(event.start.dateTime, event.start.timeZone, allDay),
      allDay,
      zone,
    };
  }
  private get store() {
    return new CalendarProviderRepository(this.db);
  }
  private get mirror() {
    return new CalendarMirror(new PostgresMirror(this.db, this.id));
  }
  private async persist(source: Source, event: GraphEvent, operationId?: string) {
    const removed = Boolean(event['@removed'] || event.isCancelled);
    const dates = this.dates(event, source);
    const etag = event['@odata.etag'] || event.changeKey || null;
    if (removed && !dates) return this.mirror.cancel(source, event.id, etag, operationId);
    if (!dates) return null;
    const recurrence = event.recurrence ? [event.recurrence] : [];
    const attendees = (event.attendees || []).map((attendee) => ({
      email: attendee.emailAddress?.address,
      displayName: attendee.emailAddress?.name,
      type: attendee.type,
      status: attendee.status,
    }));
    return this.mirror.save(source, {
      id: event.id,
      title: event.subject || '(Sem título)',
      description: event.body?.content || event.bodyPreview || '',
      ...dates,
      location: event.location?.displayName,
      recurrence,
      attendees,
      conference: this.conference(event),
      status: removed ? 'cancelled' : 'confirmed',
      url: event.webLink,
      etag,
      series: event.seriesMasterId,
      updated: event.lastModifiedDateTime,
      operationId,
      resourceMetadata: {
        eventType: event.type || 'singleInstance',
        categories: event.categories || [],
        sensitivity: event.sensitivity,
      },
      metadata: {
        eventType: event.type,
        organizer: event.organizer,
        responseStatus: event.responseStatus,
        categories: event.categories || [],
        sensitivity: event.sensitivity,
        showAs: event.showAs,
        locations: event.locations || [],
        transactionId: event.transactionId,
      },
    });
  }
  async syncSource(sourceId: string) {
    if (this.syncing.has(sourceId)) return;
    this.syncing.add(sourceId);
    try {
      const source = await this.store.source([sourceId, this.id]);
      if (!source || !source.selected) return;
      const connection = await this.graph.connection(source.connection_id, source.owner_id);
      const state = await this.store.window([sourceId]);
      const start = state?.window_start || new Date(Date.now() - 366 * 86400000);
      const end = state?.window_end || new Date(Date.now() + 730 * 86400000);
      await this.store.beginOutlookSync([sourceId, start, end]);
      const initial = `me/calendars/${encodeURIComponent(source.external_id)}/calendarView/delta?startDateTime=${encodeURIComponent(start.toISOString())}&endDateTime=${encodeURIComponent(end.toISOString())}`;
      const run = async (cursor?: string | null) => {
        let next: string | undefined = cursor || initial;
        let delta: string | undefined;
        const seen = new Set<string>();
        while (next) {
          const page: GraphPage<GraphEvent> = await this.graph.request<GraphPage<GraphEvent>>(connection, next, {
            headers: { Prefer: 'outlook.body-content-type="text"' },
          });
          for (const event of page.value || []) {
            if (!cursor && event.id && !event['@removed']) seen.add(event.id);
            await this.persist(source, event);
          }
          next = page['@odata.nextLink'];
          delta = page['@odata.deltaLink'] || delta;
        }
        if (!cursor) await this.mirror.reconcile(source, start, end, [...seen]);
        return delta;
      };
      let delta: string | undefined;
      try {
        delta = await run(state?.cursor);
      } catch (error) {
        if (!(error instanceof MicrosoftGraphError) || error.status !== 410) throw error;
        await this.store.reset([sourceId]);
        delta = await run(null);
      }
      await this.store.finish([sourceId, delta || state?.cursor || null]);
      await this.subscriptions.ensureCalendar(source).catch(() => undefined);
    } catch (error) {
      await this.store.fail([sourceId, (error as Error).message.slice(0, 1000)]).catch(() => undefined);
      throw error;
    } finally {
      this.syncing.delete(sourceId);
    }
  }

  async listItems(ownerId: string, sourceIds: string[], start: Date, end: Date) {
    const rows = await this.store.items([ownerId, this.id, sourceIds, start, end]);
    return rows.map((row) => {
      const item = calendarItem(row);
      if (row.board_id) item.metadata = { ...item.metadata, boardId: row.board_id };
      return item;
    });
  }

  private mutation(input: CalendarMutation | Partial<CalendarMutation>, source: Source) {
    const allDay = input.allDay;
    const zone = input.timeZone || source.time_zone || 'UTC';
    const body: Record<string, unknown> = {};
    if (input.title !== undefined) body.subject = input.title;
    if (input.description !== undefined) body.body = { contentType: 'text', content: input.description || '' };
    if (input.start !== undefined)
      body.start = allDay
        ? { dateTime: `${input.start.slice(0, 10)}T00:00:00`, timeZone: 'UTC' }
        : graphDateTime(input.start, zone);
    if (input.end !== undefined && input.end !== null)
      body.end = allDay
        ? { dateTime: `${input.end.slice(0, 10)}T00:00:00`, timeZone: 'UTC' }
        : graphDateTime(input.end, zone);
    if (allDay !== undefined) body.isAllDay = allDay;
    if (input.location !== undefined) body.location = { displayName: input.location || '' };
    if (input.attendees !== undefined)
      body.attendees = input.attendees.map((item) => ({
        emailAddress: { address: item.email, name: item.displayName },
        type: 'required',
      }));
    if (input.recurrence?.length) body.recurrence = input.recurrence[0];
    if (input.conference) {
      body.isOnlineMeeting = true;
      body.onlineMeetingProvider = 'teamsForBusiness';
    }
    return body;
  }
  async createItem(ownerId: string, sourceId: string, input: CalendarMutation) {
    const source = await this.store.ownedSource([sourceId, ownerId, this.id]);
    if (!source) return bad('Calendário não encontrado.', 404);
    const connection = await this.graph.connection(source.connection_id, ownerId);
    const operationId = randomUUID();
    const event = await this.graph.request<GraphEvent>(
      connection,
      `me/calendars/${encodeURIComponent(source.external_id)}/events`,
      {
        method: 'POST',
        headers: { Prefer: 'outlook.body-content-type="text"' },
        body: JSON.stringify({
          ...this.mutation(input, source),
          transactionId: operationId,
        }),
      },
    );
    return (await this.persist(source, event, operationId))!;
  }
  async getItem(ownerId: string, itemId: string) {
    const row = await this.store.item([itemId, ownerId, this.id]);
    if (!row) return bad('Evento não encontrado.', 404);
    const source: Source = {
      id: String(row.source_id),
      owner_id: ownerId,
      connection_id: String(row.connection_id),
      external_id: String(row.calendar_external_id),
      name: String(row.name),
      time_zone: row.source_time_zone as string | null,
      color: row.color as string | null,
      selected: Boolean(row.selected),
      metadata: row.source_metadata as Record<string, unknown>,
    };
    const connection = await this.graph.connection(source.connection_id, ownerId);
    const event = await this.graph.request<GraphEvent>(
      connection,
      `me/calendars/${encodeURIComponent(source.external_id)}/events/${encodeURIComponent(String(row.external_id))}`,
      { headers: { Prefer: 'outlook.body-content-type="text"' } },
    );
    return this.persist(source, event, randomUUID());
  }
  async updateItem(ownerId: string, itemId: string, input: Partial<CalendarMutation>, operationId = randomUUID()) {
    const row = await this.store.item([itemId, ownerId, this.id]);
    if (!row) return bad('Evento não encontrado.', 404);
    const connection = await this.graph.connection(String(row.connection_id), ownerId);
    const source: Source = {
      id: String(row.source_id),
      owner_id: ownerId,
      connection_id: String(row.connection_id),
      external_id: String(row.calendar_external_id),
      name: String(row.name),
      time_zone: row.source_time_zone as string | null,
      color: row.color as string | null,
      selected: Boolean(row.selected),
      metadata: row.source_metadata as Record<string, unknown>,
    };
    const event = await this.graph.request<GraphEvent>(
      connection,
      `me/calendars/${encodeURIComponent(source.external_id)}/events/${encodeURIComponent(String(row.external_id))}`,
      {
        method: 'PATCH',
        headers: {
          ...(row.etag ? { 'If-Match': String(row.etag) } : {}),
          Prefer: 'outlook.body-content-type="text"',
        },
        body: JSON.stringify(
          this.mutation(
            {
              ...input,
              allDay: input.allDay ?? Boolean(row.all_day),
              timeZone: input.timeZone || String(row.time_zone || row.source_time_zone || 'UTC'),
            },
            source,
          ),
        ),
      },
    );
    return (await this.persist(source, event, operationId))!;
  }
  async deleteItem(ownerId: string, itemId: string, operationId = randomUUID()) {
    const row = await this.store.item([itemId, ownerId, this.id]);
    if (!row) return bad('Evento não encontrado.', 404);
    const connection = await this.graph.connection(String(row.connection_id), ownerId);
    await this.graph.request<void>(
      connection,
      `me/calendars/${encodeURIComponent(String(row.calendar_external_id))}/events/${encodeURIComponent(String(row.external_id))}`,
      {
        method: 'DELETE',
        headers: row.etag ? { 'If-Match': String(row.etag) } : {},
      },
    );
    await this.mirror.remove(
      {
        id: String(row.source_id),
        owner_id: ownerId,
        connection_id: String(row.connection_id),
      },
      itemId,
      operationId,
    );
  }

  async getAvailability(ownerId: string, input: AvailabilityRequest): Promise<Availability[]> {
    const sources = await this.store.available([ownerId, this.id, input.sourceIds]);
    const grouped = new Map<string, Source[]>();
    for (const source of sources)
      grouped.set(source.connection_id, [...(grouped.get(source.connection_id) || []), source]);
    const result: Availability[] = [];
    for (const [connectionId, group] of grouped) {
      const connection = await this.graph.connection(connectionId, ownerId);
      const addresses = [
        ...new Set(
          group.map((source) => {
            const calendarOwner = source.metadata.owner as { address?: string } | undefined;
            return calendarOwner?.address || String(connection.metadata.email || '');
          }),
        ),
      ].filter(Boolean);
      const response = await this.graph.request<{
        value?: Array<{
          scheduleId?: string;
          scheduleItems?: Array<{
            start?: { dateTime?: string; timeZone?: string };
            end?: { dateTime?: string; timeZone?: string };
          }>;
        }>;
      }>(connection, 'me/calendar/getSchedule', {
        method: 'POST',
        headers: {
          Prefer: `outlook.timezone="${microsoftTimeZone(input.timeZone || 'UTC')}"`,
        },
        body: JSON.stringify({
          schedules: addresses,
          startTime: graphDateTime(input.start, input.timeZone),
          endTime: graphDateTime(input.end, input.timeZone),
          availabilityViewInterval: 30,
        }),
      });
      for (const source of group) {
        const owner = source.metadata.owner as { address?: string } | undefined;
        const address = owner?.address || String(connection.metadata.email || '');
        const schedule = response.value?.find((item) => item.scheduleId?.toLowerCase() === address.toLowerCase());
        result.push({
          sourceId: source.id,
          busy: (schedule?.scheduleItems || [])
            .filter((item) => item.start?.dateTime && item.end?.dateTime)
            .map((item) => ({
              start: graphLocalToDate(item.start!.dateTime!, item.start!.timeZone).toISOString(),
              end: graphLocalToDate(item.end!.dateTime!, item.end!.timeZone).toISOString(),
            })),
        });
      }
    }
    return result;
  }

  async sourceSelectionChanged(sourceId: string, selected: boolean) {
    if (selected) {
      const source = await this.store.source([sourceId, this.id]);
      if (source) await this.subscriptions.ensureCalendar(source);
    } else await this.subscriptions.removeForSource(sourceId);
  }
  async notification(body: { value?: unknown[] }) {
    const sources = await this.subscriptions.accept(body as Parameters<MicrosoftGraphSubscriptionManager['accept']>[0]);
    for (const source of sources) void this.syncSource(source);
    return { ok: true };
  }
  async disconnect(ownerId: string, connectionId: string) {
    const sources = await this.store.connectedSources([ownerId, connectionId, this.id]);
    for (const source of sources) await this.subscriptions.removeForSource(source.id).catch(() => undefined);
    await this.graph.disconnect(connectionId, ownerId);
    await this.store.hideConnectedSources([ownerId, connectionId, this.id]);
    return { ok: true };
  }
  private async maintenance() {
    await this.subscriptions.renewDue();
    const connections = await this.store.activeMicrosoft();
    for (const connection of connections)
      await this.discover(connection.owner_id, connection.id).catch(() => undefined);
  }
}
