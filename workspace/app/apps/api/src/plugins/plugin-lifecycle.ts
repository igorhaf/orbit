import { HttpException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { AccessRequest, AccessService } from '../access/access';
import type { Db } from '../db';
import type { PluginRegistry } from '../execution/registries';
import { assertAiCodeDevelopmentPluginCanBeEnabled } from '../execution/runtime-code-policy';
import { hasBoardViewAfterChange, REQUIRED_BOARD_VIEW_PLUGIN_IDS } from './board-views/required-views';

type Notify = (id: string) => void | Promise<void>;
type LifecycleRow = { plugin_id: string; kind: 'enabled' | 'installed'; value: boolean };

export function rejectPluginSetting(status: number, message: string): never {
  throw new HttpException(message, status);
}

/** Restore both persisted dimensions from one database snapshot; host registration
 * remains the authority for code, version, policies and default capabilities. */
export async function restorePluginLifecycle(db: Pick<Db, 'query'>, registry: PluginRegistry) {
  const rows = await db.query<LifecycleRow>(`
    SELECT plugin_id, 'enabled'::text AS kind, enabled AS value FROM public.plugin_settings
    UNION ALL
    SELECT plugin_id, 'installed'::text, installed FROM public.plugin_installations
    ORDER BY kind, plugin_id
  `);
  const ignored: Array<{ id: string; kind: LifecycleRow['kind']; reason: 'unknown-or-policy' }> = [];
  let applied = 0;
  for (const row of rows) {
    try {
      if (row.kind === 'enabled') registry.setEnabled(row.plugin_id, row.value);
      else registry.setInstalled(row.plugin_id, row.value);
      applied++;
    } catch {
      // Retain historical rows for absent capabilities and reject host-incompatible rows.
      ignored.push({ id: row.plugin_id, kind: row.kind, reason: 'unknown-or-policy' });
    }
  }
  return { applied, ignored };
}

export function validatePluginToggle(registry: PluginRegistry, runtime: string, id: string, enabled: unknown): asserts enabled is boolean {
  if (!registry.isInstalled(id)) rejectPluginSetting(404, 'O plugin não está instalado nesta instância.');
  if (typeof enabled !== 'boolean') rejectPluginSetting(400, 'Estado do plugin inválido.');
  assertAiCodeDevelopmentPluginCanBeEnabled(runtime, id, enabled);
  registry.assertCanSetEnabled(id, enabled);
}

export function pluginSettingsAuthorizer(access: AccessService, request: AccessRequest) {
  const actor = request.orbitActor;
  if (!actor) rejectPluginSetting(401, 'Faça login para continuar.');
  const token = request.headers.authorization?.replace(/^Bearer /i, '');
  if (!token) rejectPluginSetting(401, 'Faça login para continuar.');
  return async () => {
    if ((await access.authenticate(token)).id !== actor) rejectPluginSetting(403, 'Acesso não autorizado.');
    await access.require(actor, 'plugins.manage');
  };
}


export type PluginInstallationRequest = { id?: unknown; installed?: unknown; expectedVersion?: unknown };

type ProtectedPlugins = Readonly<Record<string,string>>;

export function pluginInstallationCatalog(registry: PluginRegistry, protectedPlugins: ProtectedPlugins = {}, writable = true) {
  const definitions = registry.installationCandidates();
  const eligible = new Set(definitions.map(plugin => plugin.id));
  const dependents=new Map<string,string[]>();
  const plugins = definitions.map(plugin => {
    let unavailableDependencies: string[] = [];
    try {
      const chain=registry.dependencyChain(plugin.id);
      unavailableDependencies=chain.filter(id=>!eligible.has(id));
      if(registry.isInstalled(plugin.id))for(const dependency of chain){
        if(dependency===plugin.id)continue;
        const users=dependents.get(dependency)??[];
        users.push(plugin.id);
        dependents.set(dependency,users);
      }
    } catch { unavailableDependencies = ['dependência não registrada']; }
    return {
      id:plugin.id, name:plugin.name, version:plugin.version,
      installed:registry.isInstalled(plugin.id), enabled:registry.isEnabled(plugin.id),
      configuredEnabled:registry.isConfiguredEnabled(plugin.id), dependencies:plugin.dependencies??[], unavailableDependencies,
      removalProtection:Object.hasOwn(protectedPlugins,plugin.id)?protectedPlugins[plugin.id]:null,
    };
  });
  return { writable, plugins:plugins.map(plugin=>({...plugin,dependents:dependents.get(plugin.id)??[]})) };
}

function installationPlan(registry: PluginRegistry, request: PluginInstallationRequest, protectedPlugins: ProtectedPlugins) {
  if (!request || typeof request.id !== 'string' || typeof request.installed !== 'boolean' || typeof request.expectedVersion !== 'string') {
    rejectPluginSetting(400, 'Informe o plugin, o estado de instalação e a versão observada.');
  }
  const {id,installed,expectedVersion}=request as {id:string;installed:boolean;expectedVersion:string};
  const eligible = new Set(registry.installationCandidates().map(plugin => plugin.id));
  if (!eligible.has(id)) rejectPluginSetting(404,'O pacote do plugin não está disponível neste ambiente.');
  const plugin=registry.getById(id);
  if (expectedVersion !== plugin.version) rejectPluginSetting(409,'A versão disponível mudou. Atualize o catálogo.');
  if (!installed && Object.hasOwn(protectedPlugins,id)) rejectPluginSetting(409,protectedPlugins[id]);
  let order=[id];
  if(installed){
    try { order=registry.dependencyChain(id); }
    catch { rejectPluginSetting(409,'O pacote possui dependências ainda não registradas neste ambiente.'); }
    if(order.some(dependency=>!eligible.has(dependency))) rejectPluginSetting(409,'Uma dependência não pode ser instalada neste ambiente.');
  }
  return {id,installed,version:plugin.version,order};
}

async function assertLegacyMutationAvailable(db: Db) {
  const guard = await db.one<{ generation: string | null }>(
    "SELECT to_regclass('public.editorial_authorization_generation')::text AS generation",
  );
  if (!guard || guard.generation) rejectPluginSetting(503, 'Configuração de plugins indisponível durante a transição.');
}

async function assertAnotherBoardView(client: PoolClient, registry: PluginRegistry, id: string){
  const rows = await client.query<{ plugin_id: string; enabled: boolean; installed: boolean | null }>(`
    SELECT candidate.plugin_id, COALESCE(setting.enabled,true) AS enabled, installation.installed
    FROM unnest($1::text[]) AS candidate(plugin_id)
    LEFT JOIN public.plugin_settings setting ON setting.plugin_id=candidate.plugin_id
    LEFT JOIN public.plugin_installations installation ON installation.plugin_id=candidate.plugin_id
  `, [REQUIRED_BOARD_VIEW_PLUGIN_IDS]);
  const states = new Map(rows.rows.map(row => [row.plugin_id, row.enabled && registry.isInstalled(row.plugin_id,row.installed??undefined)]));
  if (!hasBoardViewAfterChange(states,id,false)) {
    rejectPluginSetting(409, 'Mantenha ativo pelo menos um modo de quadro: Quadro visual ou Gestão estruturada.');
  }
}

/** Install a host-composed package and its dependency chain without changing its configuration.
 * Removing installation leaves records, credentials and configuration available for reinstallation. */
export async function setLegacyPluginInstallation(db: Db, registry: PluginRegistry, notify: Notify,
  request: PluginInstallationRequest, protectedPlugins: ProtectedPlugins = {}) {
  const plan = installationPlan(registry,request,protectedPlugins);
  await assertLegacyMutationAvailable(db);
  const client=await db.pool.connect();
  let commitStarted=false;
  let commitUncertain=false;
  let discard=false;
  try {
    await client.query('BEGIN');
    // Same lock as the toggle of either board view, including concurrent installations/removals.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('orbit.required-board-view',0))");
    if (!plan.installed && (REQUIRED_BOARD_VIEW_PLUGIN_IDS as readonly string[]).includes(plan.id)) {
      await assertAnotherBoardView(client,registry,plan.id);
    }
    await client.query(`INSERT INTO public.plugin_installations(plugin_id,installed)
      SELECT candidate.plugin_id,$2 FROM unnest($1::text[]) AS candidate(plugin_id)
      ON CONFLICT(plugin_id) DO UPDATE SET installed=EXCLUDED.installed,updated_at=now()
      WHERE plugin_installations.installed IS DISTINCT FROM EXCLUDED.installed`,[plan.order,plan.installed]);
    commitStarted=true;
    const result=await client.query('COMMIT');
    if(result.command!=='COMMIT')throw new Error('Confirmação da instalação indisponível.');
  } catch(error){
    if(commitStarted){commitUncertain=true;discard=true;}
    else {
      try {await client.query('ROLLBACK')}catch{discard=true;}
      throw error;
    }
  } finally {client.release(discard)}
  if(commitUncertain){
    // A lost commit response is resolved by observation, never by replaying a mutation.
    let observed:Map<string,boolean>;
    try {
      const rows=await db.query<{plugin_id:string;installed:boolean}>(
        'SELECT plugin_id,installed FROM public.plugin_installations WHERE plugin_id=ANY($1::text[])',[plan.order]);
      observed=new Map(rows.map(row=>[row.plugin_id,row.installed]));
      for(const [id,value] of observed)registry.setInstalled(id,value);
    } catch {rejectPluginSetting(503,'Não foi possível confirmar a instalação. Recarregue o catálogo.');}
    if(plan.order.some(id=>observed.get(id)!==plan.installed)){
      try {await notify(plan.id)}catch{/* Observed state remains authoritative. */}
      rejectPluginSetting(503,'A instalação não foi confirmada. Recarregue o catálogo.');
    }
  }
  // Apply all flags before publishing so subscribers observe coherent dependency state.
  for(const id of plan.order)registry.setInstalled(id,plan.installed);
  let notificationDelivered=true;
  try {await notify(plan.id)}catch{notificationDelivered=false;}
  return {...plan,enabled:registry.isEnabled(plan.id),notificationDelivered};
}

/** Legacy hosts persist the setting before changing effective capabilities.
 * The same advisory lock protects the last-board-view invariant across hosts. */
export async function setLegacyPluginEnabled(db: Db, registry: PluginRegistry, notify: Notify, id: string, enabled: boolean) {
  await assertLegacyMutationAvailable(db);
  const command = `INSERT INTO public.plugin_settings(plugin_id,enabled) VALUES($1,$2)
    ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()`;
  if (!enabled && (REQUIRED_BOARD_VIEW_PLUGIN_IDS as readonly string[]).includes(id)) {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('orbit.required-board-view',0))");
      await assertAnotherBoardView(client,registry,id);
      await client.query(command, [id,enabled]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  } else {
    await db.query(command,[id,enabled]);
  }
  registry.setEnabled(id,enabled);
  await notify(id);
  return { id,enabled };
}

/** Adapter for a host using its own legacy settings database. */
export class LegacyPluginSettingsService {
  private pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly db: Db, private readonly registry: PluginRegistry, private readonly runtime: string, private readonly notify: Notify) {}

  private serialize<T>(operation:()=>Promise<T>){
    const next=this.pending.then(operation);
    this.pending=next.catch(()=>undefined);
    return next;
  }

  toggle(id: string, enabled: unknown, authorize: () => Promise<void>) {
    return this.serialize(async()=>{
      await authorize();
      validatePluginToggle(this.registry,this.runtime,id,enabled);
      return setLegacyPluginEnabled(this.db,this.registry,this.notify,id,enabled);
    });
  }

  installationCatalog(protectedPlugins:ProtectedPlugins={}){
    return pluginInstallationCatalog(this.registry,protectedPlugins);
  }

  changeInstallation(request:PluginInstallationRequest,authorize:()=>Promise<void>,protectedPlugins:ProtectedPlugins={}){
    return this.serialize(async()=>{
      await authorize();
      return setLegacyPluginInstallation(this.db,this.registry,this.notify,request,protectedPlugins);
    });
  }
}
