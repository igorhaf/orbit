import type {PoolClient} from 'pg';
import type {DatabasePort} from '../database-port';
import {REQUIRED_BOARD_VIEW_PLUGIN_IDS} from '../plugins/board-views/required-views';
import type {PluginBoardViewState} from '../domain/plugin-installation-policy';
import type {BoardViewGuard,PluginLifecycleRow,PluginInstallationObservation,PluginLifecycleStore} from '../ports/plugin-lifecycle';

export function readPluginLifecycleSnapshot(db:Pick<DatabasePort,'query'>){
  return db.query<PluginLifecycleRow>(`
    SELECT plugin_id, 'enabled'::text AS kind, enabled AS value FROM public.plugin_settings
    UNION ALL
    SELECT plugin_id, 'installed'::text, installed FROM public.plugin_installations
    ORDER BY kind, plugin_id
  `);
}
async function observeBoardViews(client:PoolClient){
  const result=await client.query<PluginBoardViewState>(`
    SELECT candidate.plugin_id, COALESCE(setting.enabled,true) AS enabled, installation.installed
    FROM unnest($1::text[]) AS candidate(plugin_id)
    LEFT JOIN public.plugin_settings setting ON setting.plugin_id=candidate.plugin_id
    LEFT JOIN public.plugin_installations installation ON installation.plugin_id=candidate.plugin_id
  `,[REQUIRED_BOARD_VIEW_PLUGIN_IDS]);return result.rows;
}
export class PostgresPluginLifecycleStore implements PluginLifecycleStore {
  constructor(private db:Pick<DatabasePort,'query'|'one'|'pool'>){}
  snapshot(){return readPluginLifecycleSnapshot(this.db)}
  async legacyAvailable(){
    const row=await this.db.one<{generation:string|null}>("SELECT to_regclass('public.editorial_authorization_generation')::text AS generation");
    return Boolean(row&&!row.generation);
  }
  async install(order:string[],installed:boolean,guard?:BoardViewGuard){
    const client=await this.db.pool.connect();let commitStarted=false,commitUncertain=false,discard=false;
    try{
      await client.query('BEGIN');
      // Same lock as the toggle of either board view, including concurrent installations/removals.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('orbit.required-board-view',0))");
      if(guard)guard(await observeBoardViews(client));
      await client.query(`INSERT INTO public.plugin_installations(plugin_id,installed)
      SELECT candidate.plugin_id,$2 FROM unnest($1::text[]) AS candidate(plugin_id)
      ON CONFLICT(plugin_id) DO UPDATE SET installed=EXCLUDED.installed,updated_at=now()
      WHERE plugin_installations.installed IS DISTINCT FROM EXCLUDED.installed`,[order,installed]);
      commitStarted=true;
      const result=await client.query('COMMIT');
      if(result.command!=='COMMIT')throw new Error('Confirmação da instalação indisponível.');
    }catch(error){
      if(commitStarted){commitUncertain=true;discard=true;}
      else{try{await client.query('ROLLBACK')}catch{discard=true;}throw error;}
    }finally{client.release(discard)}
    return {commitUncertain};
  }
  observeInstallation(order:string[]){return this.db.query<PluginInstallationObservation>('SELECT plugin_id,installed FROM public.plugin_installations WHERE plugin_id=ANY($1::text[])',[order]);}
  async toggle(id:string,enabled:boolean,guard?:BoardViewGuard){
    const command=`INSERT INTO public.plugin_settings(plugin_id,enabled) VALUES($1,$2)
    ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()`;
    if(!guard){await this.db.query(command,[id,enabled]);return;}
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');await client.query("SELECT pg_advisory_xact_lock(hashtextextended('orbit.required-board-view',0))");
      guard(await observeBoardViews(client));await client.query(command,[id,enabled]);await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
}
