import { CalendarMirror } from '../application/calendar-mirror';
import { PostgresMirror } from '../infrastructure/calendar-mirror';
import { calendarItem } from '../domain/calendar-mirror';
import { HttpException, Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { Db } from '../db';
import { SecretVault } from '../secrets';
import { GoogleCredentials, GOOGLE_CALENDAR_SCOPES } from '../google/credentials';
import {
  INTEGRATION_OBSERVER,
  observedJsonRequest,
  type IntegrationObserver,
} from '../plugins/integration-observation';
import { googleRedirectUri } from '../google/redirect-uri';
import {
  Availability,
  AvailabilityRequest,
  CalendarMutation,
  CalendarSource,
  CalendarSourceProvider,
} from '../calendar/types';
import type { Source, Connection } from '../ports/calendar-provider';
import { CalendarProviderRepository } from '../infrastructure/calendar-provider';
type Tokens = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope?: string;
  token_type?: string;
};
type GoogleDate = { date?: string; dateTime?: string; timeZone?: string };
type GoogleEvent = {
  id: string;
  summary?: string;
  description?: string;
  start?: GoogleDate;
  end?: GoogleDate;
  location?: string;
  status?: string;
  etag?: string;
  htmlLink?: string;
  updated?: string;
  recurrence?: string[];
  recurringEventId?: string;
  originalStartTime?: GoogleDate;
  attendees?: unknown[];
  conferenceData?: unknown;
  eventType?: string;
  [key: string]: unknown;
};
type GoogleCalendar = {
  id: string;
  summary: string;
  timeZone?: string;
  backgroundColor?: string;
  accessRole?: string;
  primary?: boolean;
  selected?: boolean;
  deleted?: boolean;
  etag?: string;
};
const apiBase = 'https://www.googleapis.com/calendar/v3';
const oauthBase = 'https://oauth2.googleapis.com';
const fail = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
const safeMessage = (status: number) =>
  status === 401
    ? 'A conexão Google expirou. Reconecte a conta.'
    : status === 403
      ? 'O Google recusou esta operação. Verifique as permissões do calendário.'
      : status === 404
        ? 'Evento ou calendário não encontrado no Google.'
        : 'O Google Calendar não concluiu a operação.';

@Injectable()
export class GoogleCalendarPlugin implements CalendarSourceProvider, OnModuleInit, OnModuleDestroy {
  readonly id = 'google_calendar';
  readonly name = 'Google Calendar';
  readonly scope = 'account' as const;
  readonly contributions = {
    calendarSources: [
      {
        providerId: this.id,
        label: 'Google Calendar',
        connectPath: '/calendar/google/oauth/start',
      },
    ],
    pluginActions: [
      {
        id: 'google_calendar.list_calendars',
        label: 'Listar calendários',
        inputSchema: {
          type: 'object',
          properties: { connectionId: { type: 'string' } },
        },
      },
      {
        id: 'google_calendar.list_events',
        label: 'Listar eventos',
        inputSchema: {
          type: 'object',
          required: ['sourceId', 'start', 'end'],
          properties: {
            sourceId: { type: 'string' },
            start: { type: 'string' },
            end: { type: 'string' },
          },
        },
      },
      {
        id: 'google_calendar.get_event',
        label: 'Obter evento',
        inputSchema: {
          type: 'object',
          required: ['itemId'],
          properties: { itemId: { type: 'string' } },
        },
      },
      {
        id: 'google_calendar.create_event',
        label: 'Criar evento',
        inputSchema: {
          type: 'object',
          required: ['sourceId', 'title', 'start'],
          properties: {
            sourceId: { type: 'string' },
            title: { type: 'string' },
            start: { type: 'string' },
            end: { type: 'string' },
            description: { type: 'string' },
            location: { type: 'string' },
            allDay: { type: 'boolean' },
            timeZone: { type: 'string' },
            attendees: { type: 'array', items: { type: 'object' } },
            recurrence: { type: 'array', items: { type: 'string' } },
            conference: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
      {
        id: 'google_calendar.update_event',
        label: 'Atualizar evento',
        inputSchema: {
          type: 'object',
          required: ['itemId'],
          properties: {
            itemId: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            start: { type: 'string' },
            end: { type: 'string' },
            location: { type: 'string' },
            allDay: { type: 'boolean' },
            timeZone: { type: 'string' },
            attendees: { type: 'array', items: { type: 'object' } },
            recurrence: { type: 'array', items: { type: 'string' } },
            conference: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
      {
        id: 'google_calendar.delete_event',
        label: 'Excluir evento',
        inputSchema: {
          type: 'object',
          required: ['itemId'],
          properties: { itemId: { type: 'string' } },
        },
      },
      {
        id: 'google_calendar.get_availability',
        label: 'Consultar disponibilidade',
        inputSchema: {
          type: 'object',
          required: ['sourceIds', 'start', 'end'],
          properties: {
            sourceIds: { type: 'array', items: { type: 'string' } },
            start: { type: 'string' },
            end: { type: 'string' },
          },
        },
      },
    ],
    settingsPanels: [
      {
        id: 'google_calendar',
        label: 'Google Calendar',
        href: '/calendar?settings=google_calendar',
      },
    ],
  };
  private timer?: ReturnType<typeof setInterval>;
  private syncing = new Set<string>();
  constructor(
    @Inject(Db) private db: Db,
    @Inject(SecretVault) private vault: SecretVault,
    @Optional() @Inject(GoogleCredentials) private google?: GoogleCredentials,
    @Optional() @Inject(INTEGRATION_OBSERVER) private observer?: IntegrationObserver,
  ) {}
  onModuleInit() {
    if (process.env.ORBIT_ENV === 'development' && process.env.ORBIT_ALLOW_EXTERNAL_AUTOMATION !== 'true') return;
    this.timer = setInterval(() => void this.maintenance(), 30 * 60_000);
    this.timer.unref();
    setTimeout(() => void this.maintenance(), 5000).unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  configured() {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  }
  private config(): { clientId: string; clientSecret: string } {
    const clientId = process.env.GOOGLE_CLIENT_ID,
      clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return fail('Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no servidor.', 503);
    return { clientId, clientSecret };
  }
  private redirectUri() {
    return googleRedirectUri('calendar');
  }
  async oauthUrl(ownerId: string) {
    return (this.google ?? new GoogleCredentials(this.db, this.vault, this.observer)).start(
      ownerId,
      'calendar',
      GOOGLE_CALENDAR_SCOPES,
      this.redirectUri(),
    );
  }
  getConnectUrl(ownerId: string) {
    return this.oauthUrl(ownerId);
  }
  async oauthCallback(code: string, state: string) {
    const connection = await (this.google ?? new GoogleCredentials(this.db, this.vault, this.observer)).complete(
      code,
      state,
      'calendar',
    );
    const discovered = await this.discover(connection.ownerId, connection.id);
    for (const source of discovered.filter((item) => item.selected)) await this.syncSource(source.id);
    return connection.id;
  }
  async connections(ownerId: string) {
    const legacy = await this.store.legacyConnections([ownerId, this.id]);
    const shared = await (this.google ?? new GoogleCredentials(this.db, this.vault, this.observer)).available(
      ownerId,
      GOOGLE_CALENDAR_SCOPES,
    );
    return [
      ...legacy,
      ...shared
        .filter((row) => row.pluginId === 'google')
        .map((row) => ({
          id: row.id,
          display_name: row.name,
          enabled: true,
          metadata: {},
          created_at: null,
          updated_at: null,
        })),
    ];
  }
  private async connection(id: string, ownerId?: string): Promise<Connection> {
    const row = await this.store.connection(ownerId ? [id, [this.id, 'google'], ownerId] : [id, [this.id, 'google']]);
    if (!row) return fail('Conexão Google não encontrada.', 404);
    return row;
  }
  private async token(connection: Connection) {
    if (connection.plugin_id === 'google')
      return (this.google ?? new GoogleCredentials(this.db, this.vault, this.observer)).token(
        connection.owner_id,
        connection.id,
        GOOGLE_CALENDAR_SCOPES,
      );
    let tokens = this.vault.open<Tokens>(connection.credentials_encrypted);
    if (tokens.expires_at > Date.now() + 60_000) return tokens.access_token;
    const { clientId, clientSecret } = this.config();
    if (!tokens.refresh_token) fail('A conexão Google precisa ser refeita.', 401);
    const raw = await observedJsonRequest(
      this.observer,
      'google_authorization',
      `${oauthBase}/token`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: String(tokens.refresh_token),
          grant_type: 'refresh_token',
        }),
        signal: AbortSignal.timeout(15_000),
      },
      async (response, json) => {
        if (!response.ok) fail('Não foi possível renovar a conexão Google.', 401);
        return (await json()) as Record<string, unknown>;
      },
      { sensitive: true },
    );
    tokens = {
      ...tokens,
      access_token: String(raw.access_token),
      expires_at: Date.now() + Number(raw.expires_in || 3600) * 1000,
    };
    await this.store.saveCredentials([connection.id, this.vault.seal(tokens)]);
    return tokens.access_token;
  }
  private async request<T>(connection: Connection, path: string, init: RequestInit = {}) {
    const token = await this.token(connection);
    return observedJsonRequest(
      this.observer,
      'google_calendar',
      `${apiBase}/${path}`,
      {
        ...init,
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          ...(init.headers || {}),
        },
        signal: AbortSignal.timeout(20_000),
      },
      async (response, json) => {
        if (!response.ok) {
          const error = new Error(safeMessage(response.status)) as Error & { status?: number };
          error.status = response.status;
          throw error;
        }
        return response.status === 204 ? (undefined as T) : ((await json()) as T);
      },
    );
  }
  async discover(ownerId: string, connectionId: string) {
    const connection = await this.connection(connectionId, ownerId);
    let syncToken =
      typeof connection.metadata.calendarListSyncToken === 'string'
        ? connection.metadata.calendarListSyncToken
        : undefined;
    let pageToken: string | undefined;
    const reconcile = async () => {
      do {
        const query = new URLSearchParams({ maxResults: '250' });
        if (syncToken) query.set('syncToken', syncToken);
        if (pageToken) query.set('pageToken', pageToken);
        const page = await this.request<{
          items?: GoogleCalendar[];
          nextPageToken?: string;
          nextSyncToken?: string;
        }>(connection, `users/me/calendarList?${query}`);
        for (const calendar of page.items || []) {
          if (calendar.deleted) {
            await this.store.hideSource([ownerId, this.id, connectionId, calendar.id]);
            continue;
          }
          await this.store.upsertGoogleSource([
            ownerId,
            this.id,
            connectionId,
            calendar.id,
            calendar.summary,
            calendar.timeZone || null,
            calendar.backgroundColor || null,
            calendar.accessRole || null,
            Boolean(calendar.primary),
            Boolean(calendar.selected || calendar.primary),
            JSON.stringify({
              create: ['owner', 'writer'].includes(calendar.accessRole || ''),
              update: ['owner', 'writer'].includes(calendar.accessRole || ''),
              delete: ['owner', 'writer'].includes(calendar.accessRole || ''),
              availability: true,
              sync: true,
            }),
            JSON.stringify({ etag: calendar.etag }),
          ]);
        }
        pageToken = page.nextPageToken;
        if (page.nextSyncToken)
          await this.store.discovery([
            connectionId,
            JSON.stringify({
              calendarListSyncToken: page.nextSyncToken,
              lastDiscoveryAt: new Date().toISOString(),
            }),
          ]);
      } while (pageToken);
    };
    try {
      await reconcile();
    } catch (error) {
      if ((error as Error & { status?: number }).status !== 410) throw error;
      syncToken = undefined;
      pageToken = undefined;
      await this.store.clearDiscovery([connectionId]);
      await reconcile();
    }
    return this.listSources(ownerId, connectionId);
  }
  async listSources(ownerId: string, connectionId?: string): Promise<CalendarSource[]> {
    const rows = await this.store.sources(connectionId ? [ownerId, this.id, connectionId] : [ownerId, this.id]);
    return rows.map((row) => ({
      id: row.id,
      providerId: this.id,
      connectionId: row.connection_id,
      externalId: row.external_id,
      name: row.name,
      timeZone: row.time_zone,
      color: row.color,
      primary: Boolean((row as unknown as { is_primary: boolean }).is_primary),
      selected: row.selected,
      visible: Boolean((row as unknown as { visible: boolean }).visible),
      isDefault: Boolean((row as unknown as { is_default: boolean }).is_default),
      capabilities: (row as unknown as { capabilities: Record<string, boolean> }).capabilities,
      metadata: row.metadata,
    }));
  }
  private date(value: GoogleDate | undefined, defaultZone?: string | null) {
    if (value?.dateTime)
      return {
        at: new Date(value.dateTime),
        allDay: false,
        timeZone: value.timeZone || defaultZone || null,
      };
    if (value?.date)
      return {
        at: new Date(`${value.date}T00:00:00.000Z`),
        allDay: true,
        timeZone: value.timeZone || defaultZone || null,
      };
    return null;
  }
  private get store() {
    return new CalendarProviderRepository(this.db);
  }
  private get mirror() {
    return new CalendarMirror(new PostgresMirror(this.db, this.id));
  }
  private async persist(source: Source, event: GoogleEvent, operationId?: string) {
    const start = this.date(event.start, source.time_zone);
    if (!start && event.status === 'cancelled')
      return this.mirror.cancel(source, event.id, event.etag || null, operationId);
    if (!start) return null;
    const end = this.date(event.end, source.time_zone);
    const metadata = { eventType: event.eventType || 'default' };
    return this.mirror.save(source, {
      id: event.id,
      title: event.summary || '(Sem título)',
      description: event.description || '',
      start: start.at,
      end: end?.at || start.at,
      allDay: start.allDay,
      zone: start.timeZone,
      location: event.location,
      recurrence: event.recurrence || [],
      attendees: event.attendees || [],
      conference: event.conferenceData,
      status: event.status || 'confirmed',
      url: event.htmlLink,
      etag: event.etag || null,
      series: event.recurringEventId,
      occurrence: event.originalStartTime?.dateTime || event.originalStartTime?.date,
      updated: event.updated,
      operationId,
      metadata,
      resourceMetadata: metadata,
    });
  }
  async syncSource(sourceId: string) {
    if (this.syncing.has(sourceId)) return;
    this.syncing.add(sourceId);
    try {
      const source = await this.store.source([sourceId, this.id]);
      if (!source || !source.selected) return;
      const connection = await this.connection(source.connection_id);
      const state = await this.store.cursor([source.id]);
      await this.store.beginGoogleSync([source.id]);
      let cursor = state?.cursor || null,
        pageToken: string | undefined,
        nextSync: string | undefined;
      const run = async (syncToken: string | null) => {
        do {
          const query = new URLSearchParams({
            maxResults: '2500',
            showDeleted: 'true',
            singleEvents: 'false',
          });
          if (syncToken) query.set('syncToken', syncToken);
          if (pageToken) query.set('pageToken', pageToken);
          const page = await this.request<{
            items?: GoogleEvent[];
            nextPageToken?: string;
            nextSyncToken?: string;
          }>(connection, `calendars/${encodeURIComponent(source.external_id)}/events?${query}`);
          for (const event of page.items || []) await this.persist(source, event);
          pageToken = page.nextPageToken;
          nextSync = page.nextSyncToken || nextSync;
        } while (pageToken);
      };
      try {
        await run(cursor);
      } catch (error) {
        if ((error as Error & { status?: number }).status !== 410) throw error;
        cursor = null;
        pageToken = undefined;
        await this.store.reset([source.id]);
        await run(null);
      }
      await this.store.finish([source.id, nextSync || cursor]);
      await this.ensureWatch(source).catch(() => undefined);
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
  async getItem(ownerId: string, itemId: string) {
    const row = await this.store.item([itemId, ownerId, this.id]);
    if (!row) return fail('Evento não encontrado.', 404);
    const source: Source = {
      id: String(row.source_id),
      owner_id: ownerId,
      connection_id: String(row.connection_id),
      external_id: String(row.calendar_external_id),
      name: String(row.name),
      time_zone: row.source_time_zone as string | null,
      color: row.color as string | null,
      selected: Boolean(row.selected),
      metadata: (row.source_metadata || {}) as Record<string, unknown>,
    };
    const connection = await this.connection(source.connection_id, ownerId);
    const event = await this.request<GoogleEvent>(
      connection,
      `calendars/${encodeURIComponent(source.external_id)}/events/${encodeURIComponent(String(row.external_id))}`,
    );
    return (await this.persist(source, event))!;
  }
  private googleDate(date: string, allDay?: boolean, timeZone?: string | null) {
    if (allDay) return { date: new Date(date).toISOString().slice(0, 10) };
    return {
      dateTime: new Date(date).toISOString(),
      ...(timeZone ? { timeZone } : {}),
    };
  }
  async createItem(ownerId: string, sourceId: string, input: CalendarMutation) {
    const source = await this.store.ownedSource([sourceId, ownerId, this.id]);
    if (!source) return fail('Calendário não encontrado.', 404);
    const connection = await this.connection(source.connection_id, ownerId),
      operationId = randomUUID();
    const body: Record<string, unknown> = {
      summary: input.title,
      description: input.description || '',
      start: this.googleDate(input.start, input.allDay, input.timeZone || source.time_zone),
      end: this.googleDate(input.end || input.start, input.allDay, input.timeZone || source.time_zone),
      location: input.location || undefined,
      attendees: input.attendees,
      recurrence: input.recurrence,
    };
    if (input.conference)
      body.conferenceData = {
        createRequest: {
          requestId: operationId,
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      };
    const event = await this.request<GoogleEvent>(
      connection,
      `calendars/${encodeURIComponent(source.external_id)}/events?conferenceDataVersion=1&sendUpdates=all`,
      { method: 'POST', body: JSON.stringify(body) },
    );
    return (await this.persist(source, event, operationId))!;
  }
  async updateItem(ownerId: string, itemId: string, input: Partial<CalendarMutation>, operationId = randomUUID()) {
    const row = await this.store.item([itemId, ownerId, this.id]);
    if (!row) return fail('Evento não encontrado.', 404);
    const connection = await this.connection(String(row.connection_id), ownerId);
    const body: Record<string, unknown> = {};
    if (input.title !== undefined) body.summary = input.title;
    if (input.description !== undefined) body.description = input.description;
    if (input.location !== undefined) body.location = input.location;
    if (input.start !== undefined)
      body.start = this.googleDate(
        input.start,
        input.allDay ?? Boolean(row.all_day),
        input.timeZone || String(row.time_zone || row.source_time_zone || ''),
      );
    if (input.end !== undefined)
      body.end = this.googleDate(
        input.end || input.start!,
        input.allDay ?? Boolean(row.all_day),
        input.timeZone || String(row.time_zone || row.source_time_zone || ''),
      );
    if (input.attendees !== undefined) body.attendees = input.attendees;
    if (input.recurrence !== undefined) body.recurrence = input.recurrence;
    const event = await this.request<GoogleEvent>(
      connection,
      `calendars/${encodeURIComponent(String(row.calendar_external_id))}/events/${encodeURIComponent(String(row.external_id))}?conferenceDataVersion=1&sendUpdates=all`,
      {
        method: 'PATCH',
        headers: row.etag ? { 'if-match': String(row.etag) } : {},
        body: JSON.stringify(body),
      },
    );
    return (await this.persist(
      {
        id: String(row.source_id),
        owner_id: ownerId,
        connection_id: String(row.connection_id),
        external_id: String(row.calendar_external_id),
        name: String(row.name),
        time_zone: row.source_time_zone as string | null,
        color: row.color as string | null,
        selected: Boolean(row.selected),
        metadata: row.source_metadata as Record<string, unknown>,
      },
      event,
      operationId,
    ))!;
  }
  async deleteItem(ownerId: string, itemId: string, operationId = randomUUID()) {
    const row = await this.store.item([itemId, ownerId, this.id]);
    if (!row) return fail('Evento não encontrado.', 404);
    const connection = await this.connection(String(row.connection_id), ownerId);
    await this.request<void>(
      connection,
      `calendars/${encodeURIComponent(String(row.calendar_external_id))}/events/${encodeURIComponent(String(row.external_id))}?sendUpdates=all`,
      {
        method: 'DELETE',
        headers: row.etag ? { 'if-match': String(row.etag) } : {},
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
    const byConnection = new Map<string, Source[]>();
    for (const source of sources)
      byConnection.set(source.connection_id, [...(byConnection.get(source.connection_id) || []), source]);
    const output: Availability[] = [];
    for (const [connectionId, items] of byConnection) {
      const connection = await this.connection(connectionId, ownerId);
      const data = await this.request<{
        calendars: Record<string, { busy?: Array<{ start: string; end: string }> }>;
      }>(connection, 'freeBusy', {
        method: 'POST',
        body: JSON.stringify({
          timeMin: input.start,
          timeMax: input.end,
          timeZone: input.timeZone,
          items: items.map((source) => ({ id: source.external_id })),
        }),
      });
      for (const source of items)
        output.push({
          sourceId: source.id,
          busy: data.calendars[source.external_id]?.busy || [],
        });
    }
    return output;
  }
  private async ensureWatch(source: Source) {
    const webhook = process.env.GOOGLE_CALENDAR_WEBHOOK_URL;
    if (!webhook || !/^https:\/\//.test(webhook)) return;
    const current = await this.store.currentWatch([source.id]);
    if (current && new Date(current.expires_at).getTime() > Date.now() + 24 * 3600000) return;
    const connection = await this.connection(source.connection_id),
      channelId = randomUUID(),
      secret = randomBytes(32).toString('base64url'),
      expiration = Date.now() + 6 * 86400000;
    const response = await this.request<{
      resourceId?: string;
      expiration?: string;
    }>(connection, `calendars/${encodeURIComponent(source.external_id)}/events/watch`, {
      method: 'POST',
      body: JSON.stringify({
        id: channelId,
        type: 'web_hook',
        address: webhook,
        token: secret,
        expiration,
      }),
    });
    if (current?.provider_resource_id)
      await this.request<void>(connection, 'channels/stop', {
        method: 'POST',
        body: JSON.stringify({
          id: current.provider_channel_id,
          resourceId: current.provider_resource_id,
        }),
      }).catch(() => undefined);
    await this.store.replaceWatch([source.id]);
    await this.store.insertWatch([
      source.id,
      channelId,
      response.resourceId || null,
      this.vault.seal({ secret }),
      new Date(Number(response.expiration || expiration)),
    ]);
  }
  async notification(channelId: string, token: string | undefined) {
    const channel = await this.store.watch([channelId]);
    if (!channel || channel.status !== 'active' || !token) return false;
    const expected = this.vault.open<{ secret: string }>(channel.secret_encrypted).secret;
    const a = Buffer.from(token),
      b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    setImmediate(() => void this.syncSource(channel.source_id).catch(() => undefined));
    return true;
  }
  async sourceSelectionChanged(sourceId: string, selected: boolean) {
    if (selected) return;
    const source = await this.store.source([sourceId, this.id]);
    if (!source) return;
    const connection = await this.connection(source.connection_id);
    const channels = await this.store.activeWatches([sourceId]);
    for (const channel of channels)
      if (channel.provider_resource_id)
        await this.request<void>(connection, 'channels/stop', {
          method: 'POST',
          body: JSON.stringify({
            id: channel.provider_channel_id,
            resourceId: channel.provider_resource_id,
          }),
        }).catch(() => undefined);
    await this.store.stopWatches([sourceId]);
  }
  private async maintenance() {
    const sources = await this.store.expiringSources([this.id]);
    for (const source of sources) await this.ensureWatch(source).catch(() => undefined);
    const connections = await this.store.enabledConnections([[this.id, 'google']]);
    const sharedByOwner = new Map<string, Set<string>>();
    for (const connection of connections) {
      if (connection.plugin_id === 'google') {
        if (!sharedByOwner.has(connection.owner_id))
          sharedByOwner.set(
            connection.owner_id,
            new Set(
              (
                await (this.google ?? new GoogleCredentials(this.db, this.vault, this.observer)).available(
                  connection.owner_id,
                  GOOGLE_CALENDAR_SCOPES,
                )
              ).map((row) => row.id),
            ),
          );
        if (!sharedByOwner.get(connection.owner_id)?.has(connection.id)) continue;
      }
      await this.discover(connection.owner_id, connection.id).catch(() => undefined);
    }
  }
}
