import type { DatabasePort } from '../database-port';
import type { Connection, Source } from '../ports/calendar-provider';
export class CalendarProviderRepository {
  constructor(private readonly db: DatabasePort) {}
  legacyConnections(args: [string, string]) {
    return this.db.query(
      'SELECT id,display_name,enabled,metadata,created_at,updated_at FROM integration_connections WHERE owner_id=$1 AND plugin_id=$2 ORDER BY created_at',
      args,
    );
  }
  connection(args: [string, string[], string?]) {
    return this.db.one<Connection>(
      'SELECT * FROM integration_connections WHERE id=$1 AND plugin_id=ANY($2::text[]) AND enabled' +
        (args.length === 3 ? ' AND owner_id=$3' : ''),
      args,
    );
  }
  saveCredentials(args: [string, string]) {
    return this.db.query(
      'UPDATE integration_connections SET credentials_encrypted=$2,updated_at=now() WHERE id=$1',
      args,
    );
  }
  hideSource(args: [string, string, string, string]) {
    return this.db.query(
      'UPDATE calendar_sources SET selected=false,visible=false,updated_at=now() WHERE owner_id=$1 AND provider_id=$2 AND connection_id=$3 AND external_id=$4',
      args,
    );
  }
  upsertGoogleSource(
    args: [
      string,
      string,
      string,
      string,
      string,
      string | null,
      string | null,
      string | null,
      boolean,
      boolean,
      string,
      string,
    ],
  ) {
    return this.db.query(
      `INSERT INTO calendar_sources(owner_id,provider_id,connection_id,external_id,name,time_zone,color,access_role,is_primary,selected,visible,capabilities,metadata)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,$11,$12) ON CONFLICT(owner_id,provider_id,connection_id,external_id) DO UPDATE SET name=excluded.name,time_zone=excluded.time_zone,color=excluded.color,access_role=excluded.access_role,is_primary=excluded.is_primary,metadata=excluded.metadata,updated_at=now()`,
      args,
    );
  }
  discovery(args: [string, string]) {
    return this.db.query(
      'UPDATE integration_connections SET metadata=metadata||$2::jsonb,updated_at=now() WHERE id=$1',
      args,
    );
  }
  clearDiscovery(args: [string]) {
    return this.db.query(
      "UPDATE integration_connections SET metadata=metadata-'calendarListSyncToken' WHERE id=$1",
      args,
    );
  }
  sources(args: [string, string, string?]) {
    return this.db.query<Source>(
      'SELECT * FROM calendar_sources WHERE owner_id=$1 AND provider_id=$2' +
        (args.length === 3 ? ' AND connection_id=$3' : ''),
      args,
    );
  }
  source(args: [string, string]) {
    return this.db.one<Source>('SELECT * FROM calendar_sources WHERE id=$1 AND provider_id=$2', args);
  }
  cursor(args: [string]) {
    return this.db.one<{ cursor: string | null }>('SELECT cursor FROM calendar_sync_states WHERE source_id=$1', args);
  }
  beginGoogleSync(args: [string]) {
    return this.db.query(
      `INSERT INTO calendar_sync_states(source_id,status) VALUES($1,'syncing') ON CONFLICT(source_id) DO UPDATE SET status='syncing',last_error=NULL,updated_at=now()`,
      args,
    );
  }
  reset(args: [string]) {
    return this.db.query('UPDATE calendar_sync_states SET cursor=NULL WHERE source_id=$1', args);
  }
  finish(args: [string, string | null | undefined]) {
    return this.db.query(
      "UPDATE calendar_sync_states SET cursor=$2,status='idle',last_synced_at=now(),last_error=NULL,updated_at=now() WHERE source_id=$1",
      args,
    );
  }
  fail(args: [string, string]) {
    return this.db.query(
      "INSERT INTO calendar_sync_states(source_id,status,last_error) VALUES($1,'error',$2) ON CONFLICT(source_id) DO UPDATE SET status='error',last_error=$2,updated_at=now()",
      args,
    );
  }
  items(args: [string, string, string[], Date, Date]) {
    return this.db.query<Record<string, unknown>>(
      `SELECT i.*,l.board_id,c.url_token AS card_url_token FROM calendar_items i JOIN calendar_sources s ON s.id=i.source_id AND s.owner_id=i.owner_id LEFT JOIN cards c ON c.id=i.card_id LEFT JOIN lists l ON l.id=c.list_id
       WHERE i.owner_id=$1 AND s.provider_id=$2 AND i.source_id=ANY($3::uuid[]) AND i.start_at<$5 AND COALESCE(i.end_at,i.start_at)>=$4 ORDER BY i.start_at`,
      args,
    );
  }
  item(args: [string, string, string]) {
    return this.db.one<Record<string, unknown>>(
      'SELECT i.*,s.connection_id,s.external_id AS calendar_external_id,s.owner_id,s.name,s.time_zone AS source_time_zone,s.color,s.selected,s.metadata AS source_metadata FROM calendar_items i JOIN calendar_sources s ON s.id=i.source_id AND s.owner_id=i.owner_id WHERE i.id=$1 AND i.owner_id=$2 AND s.provider_id=$3',
      args,
    );
  }
  ownedSource(args: [string, string, string]) {
    return this.db.one<Source>('SELECT * FROM calendar_sources WHERE id=$1 AND owner_id=$2 AND provider_id=$3', args);
  }
  available(args: [string, string, string[]]) {
    return this.db.query<Source>(
      'SELECT * FROM calendar_sources WHERE owner_id=$1 AND provider_id=$2 AND id=ANY($3::uuid[])',
      args,
    );
  }
  currentWatch(args: [string]) {
    return this.db.one<{
      id: string;
      expires_at: Date;
      provider_channel_id: string;
      provider_resource_id: string | null;
    }>(
      "SELECT id,expires_at,provider_channel_id,provider_resource_id FROM calendar_watch_channels WHERE source_id=$1 AND status='active' ORDER BY expires_at DESC LIMIT 1",
      args,
    );
  }
  replaceWatch(args: [string]) {
    return this.db.query(
      "UPDATE calendar_watch_channels SET status='replaced',updated_at=now() WHERE source_id=$1 AND status='active'",
      args,
    );
  }
  insertWatch(args: [string, string, string | null, string, Date]) {
    return this.db.query(
      'INSERT INTO calendar_watch_channels(source_id,provider_channel_id,provider_resource_id,secret_encrypted,expires_at) VALUES($1,$2,$3,$4,$5)',
      args,
    );
  }
  watch(args: [string]) {
    return this.db.one<{
      source_id: string;
      secret_encrypted: string;
      status: string;
    }>('SELECT * FROM calendar_watch_channels WHERE provider_channel_id=$1', args);
  }
  activeWatches(args: [string]) {
    return this.db.query<{
      provider_channel_id: string;
      provider_resource_id: string | null;
    }>(
      "SELECT provider_channel_id,provider_resource_id FROM calendar_watch_channels WHERE source_id=$1 AND status='active'",
      args,
    );
  }
  stopWatches(args: [string]) {
    return this.db.query(
      "UPDATE calendar_watch_channels SET status='stopped',updated_at=now() WHERE source_id=$1 AND status='active'",
      args,
    );
  }
  expiringSources(args: [string]) {
    return this.db.query<Source>(
      `SELECT s.* FROM calendar_sources s LEFT JOIN calendar_watch_channels w ON w.source_id=s.id AND w.status='active' AND w.expires_at>now()+interval '24 hours' WHERE s.provider_id=$1 AND s.selected AND w.id IS NULL`,
      args,
    );
  }
  enabledConnections(args: [string[]]) {
    return this.db.query<Connection>(
      "SELECT * FROM integration_connections WHERE plugin_id=ANY($1::text[]) AND enabled AND COALESCE((metadata->>'lastDiscoveryAt')::timestamptz,'epoch')<now()-interval '6 hours'",
      args,
    );
  }
  selection(args: [string, string, string, string]) {
    return this.db.one<{ selected: boolean }>(
      'SELECT selected FROM calendar_sources WHERE owner_id=$1 AND provider_id=$2 AND connection_id=$3 AND external_id=$4',
      args,
    );
  }
  upsertOutlookSource(
    args: [string, string, string, string, string, string, string, boolean, boolean, string, string],
  ) {
    return this.db.query(
      `INSERT INTO calendar_sources(owner_id,provider_id,connection_id,external_id,name,color,access_role,is_primary,selected,capabilities,metadata)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT(owner_id,provider_id,connection_id,external_id) DO UPDATE SET name=excluded.name,color=excluded.color,access_role=excluded.access_role,is_primary=excluded.is_primary,capabilities=excluded.capabilities,metadata=excluded.metadata,visible=true,updated_at=now()`,
      args,
    );
  }
  hideMissing(args: [string, string, string, string[]]) {
    return this.db.query(
      'UPDATE calendar_sources SET visible=false,selected=false,updated_at=now() WHERE owner_id=$1 AND provider_id=$2 AND connection_id=$3 AND NOT(external_id=ANY($4::text[]))',
      args,
    );
  }
  microsoftConnection<T extends Record<string, unknown>>(args: [string, string]) {
    return this.db.query<T>(
      "SELECT * FROM integration_connections WHERE id=$1 AND owner_id=$2 AND plugin_id='microsoft' AND enabled",
      args,
    );
  }
  microsoftConnections<T extends Record<string, unknown>>(args: [string]) {
    return this.db.query<T>(
      "SELECT * FROM integration_connections WHERE owner_id=$1 AND plugin_id='microsoft' AND enabled",
      args,
    );
  }
  outlookSources(args: [string, string, string?]) {
    return this.db.query<Record<string, unknown>>(
      `SELECT * FROM calendar_sources WHERE owner_id=$1 AND provider_id=$2${args.length === 3 ? ' AND connection_id=$3' : ''} ORDER BY is_primary DESC,name`,
      args,
    );
  }
  window(args: [string]) {
    return this.db.one<{
      cursor: string | null;
      window_start: Date | null;
      window_end: Date | null;
    }>('SELECT * FROM calendar_sync_states WHERE source_id=$1', args);
  }
  beginOutlookSync(args: [string, Date, Date]) {
    return this.db.query(
      `INSERT INTO calendar_sync_states(source_id,status,window_start,window_end) VALUES($1,'syncing',$2,$3)
         ON CONFLICT(source_id) DO UPDATE SET status='syncing',last_error=NULL,window_start=COALESCE(calendar_sync_states.window_start,$2),window_end=COALESCE(calendar_sync_states.window_end,$3),updated_at=now()`,
      args,
    );
  }
  connectedSources(args: [string, string, string]) {
    return this.db.query<{ id: string }>(
      'SELECT id FROM calendar_sources WHERE owner_id=$1 AND connection_id=$2 AND provider_id=$3',
      args,
    );
  }
  hideConnectedSources(args: [string, string, string]) {
    return this.db.query(
      'UPDATE calendar_sources SET selected=false,visible=false,updated_at=now() WHERE owner_id=$1 AND connection_id=$2 AND provider_id=$3',
      args,
    );
  }
  activeMicrosoft() {
    return this.db.query<{ owner_id: string; id: string }>(
      "SELECT owner_id,id FROM integration_connections WHERE plugin_id='microsoft' AND enabled AND COALESCE((metadata->>'lastDiscoveryAt')::timestamptz,'epoch')<now()-interval '6 hours'",
    );
  }
}
