import {inventoryHeaders} from '../../../access/environment-inventory-auth';
import { HttpException, Injectable } from '@nestjs/common';
import {controlSelected,controlStatus,controlSummary} from './control-client';
import { execFile, spawn } from 'node:child_process';
import { appendFileSync, statSync } from 'node:fs';
import { mkdir, open, readFile, readdir, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import { APPLICATION_IDS, readRegistry } from './model';

const execute = promisify(execFile);
const orbitRoot = resolve(process.env.ORBIT_ROOT_DIR || resolve(process.cwd(), '../../../..'));
const projectsRoot = `${resolve(orbitRoot, '..')}/`;
const historyRoot = resolve(process.env.ORBIT_ENVIRONMENT_STATE_DIR || join(orbitRoot, 'workspace/app/data/environment-management'));
const forgePath = resolve(orbitRoot, 'forge/app');
const workspacePath = resolve(orbitRoot, 'workspace/app');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const releaseOperationsCapabilities = Object.freeze({
  runtime: 'native', inventory: true, historyReadOnly: true,
  nativeProcessActions: '/api/applications/:id/actions',
  plans: true, validationJobs: true, publication: true, nativePromotion: true, cloning: false,
  rollback: false, databaseRestore: false,
});

type Item = Record<string, unknown>;
const object = (value: unknown): Item => value && typeof value === 'object' && !Array.isArray(value) ? value as Item : {};
const identifier = (value: unknown): string => typeof value === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(value) ? value : '';
const pluginIdentifier = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9._-]{0,159}$/.test(value);
const stamp = (value: unknown): string | undefined => typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(value) ? value : undefined;
const revision = (value: unknown): string | undefined => typeof value === 'string' && /^[a-f0-9]{7,64}$/i.test(value) ? value : undefined;
const safeText = (value: unknown, fallback: string): string => typeof value === 'string' && /^[\p{L}\p{N} ._/-]{1,100}$/u.test(value) ? value : fallback;
const releaseName = (id: string, fallback: string): string => ({ orbit: 'Workspace', 'orbit-dev': 'Forge' }[id] || fallback);
const releaseId = (id: string): string => ({ orbit: 'prod', 'orbit-dev': 'dev' }[id] || id);
const nativeServiceUnits = new Set(APPLICATION_IDS.flatMap(id => ['api', 'web'].map(kind => `native-${id}-${kind}.service`)));

async function json(path: string): Promise<unknown> {
  const info = await stat(path);
  if (info.size > 2_000_000) throw new Error('Metadata exceeds permitted size');
  return JSON.parse(await readFile(path, 'utf8')) as unknown;
}

@Injectable()
export class ReleaseOperationsService {
  get capabilities(){
    return controlSelected()?{...releaseOperationsCapabilities,publication:false,nativePromotion:false}:releaseOperationsCapabilities;
  }
  private readonly activeReleases = new Set<string>();

  private async catalog(): Promise<Array<Item & { id: string }>> {
    const source = readRegistry();
    const list = source.applications as unknown[];
    return list.map(value => object(value)).filter(value => identifier(value.id)).map(value => ({ ...value, path: typeof value.path === 'string' ? resolve(orbitRoot, value.path) : '', id: identifier(value.id) }));
  }

  private async git(path: string, args: string[]): Promise<string> {
    const result = await execute('git', ['-C', path, ...args], { timeout: 4000, maxBuffer: 512_000 });
    return result.stdout.trim();
  }

  private async runtimeIdentity() {
    const applications = await this.catalog();
    const workspace = applications.find(app => app.id === 'orbit');
    const expected = ['native-orbit-api.service', 'native-orbit-web.service'];
    const units = Array.isArray(workspace?.components) ? workspace!.components.map(component => object(component).unit).filter((unit): unit is string => typeof unit === 'string').sort() : [];
    if (!workspace || resolve(String(workspace.path || '')) !== workspacePath || units.join(',') !== [...expected].sort().join(',')) {
      throw new HttpException('Identidade ou serviços do Workspace divergem do catálogo autorizado; pipeline bloqueado.', 409);
    }
    const [realForge, realWorkspace] = await Promise.all([realpath(forgePath), realpath(workspacePath)]);
    if (realForge !== forgePath || realWorkspace !== workspacePath) throw new HttpException('O caminho físico do Forge ou Workspace não corresponde ao catálogo autorizado.', 409);
  }

  private async component(unit: unknown, endpoint?: unknown) {
    // Registry content cannot inject arbitrary unit names or systemctl operations.
    if (typeof unit !== 'string' || !nativeServiceUnits.has(unit)) return null;
    let health: 'healthy' | 'unhealthy' | 'unknown' = 'unknown';
    if (typeof endpoint === 'string') {
      try {
        const response = await fetch(endpoint, { signal: AbortSignal.timeout(1800) });
        health = response.status === 200 ? 'healthy' : 'unhealthy';
      } catch { health = 'unhealthy'; }
    }
    try {
      const result = await execute('systemctl', ['--user', 'show', unit, '--property=ActiveState,SubState,ActiveEnterTimestamp', '--no-pager'], { timeout: 3000, maxBuffer: 2048 });
      const values = Object.fromEntries(result.stdout.trim().split('\n').map(line => line.split('=')));
      const state = values.ActiveState || 'unknown';
      const activeSince = values.ActiveEnterTimestamp && Date.parse(values.ActiveEnterTimestamp);
      return { name: unit, state, health: health === 'unknown' ? state === 'active' ? 'healthy' : 'unhealthy' : health, runtime: 'native', subState: values.SubState || 'unknown', startedAt: activeSince && Number.isFinite(activeSince) ? new Date(activeSince).toISOString() : undefined };
    } catch { return { name: unit, state: 'unavailable', health: health === 'healthy' ? health : 'unknown', runtime: 'native' }; }
  }

  private async monitoringComponent(kind: 'api'|'web', endpoint: unknown) {
    let health: 'healthy'|'unhealthy'|'unknown' = 'unknown';
    if (typeof endpoint === 'string') {
      try {
        const url = new URL(endpoint);
        if (url.protocol === 'http:' && url.hostname === '127.0.0.1' && !url.username && !url.password) {
          const response = await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(1800)});
          health = response.status === 200 ? 'healthy' : 'unhealthy';
          await response.body?.cancel();
        }
      } catch { health = 'unhealthy'; }
    }
    return {name:kind,state:'unmanaged',health,runtime:'monitoring-only'};
  }

  private async livePluginInventory(apiUrl: unknown, runtime: string): Promise<{ plugins: Item[]; core?: { version: string; pluginApiVersion: number }; sourcePackageVersion?: string } | { error: string } | null> {
    if (typeof apiUrl !== 'string') return { error: 'Endpoint da API não cadastrado.' };
    if (!process.env.ORBIT_RUNTIME_INVENTORY_SECRET || process.env.ORBIT_RUNTIME_INVENTORY_SECRET.trim().length < 32) return { error: 'Segredo de inventário ORBIT_RUNTIME_INVENTORY_SECRET ausente ou inválido.' };
    try {
      const healthUrl = new URL(apiUrl);
      if (!['http:', 'https:'].includes(healthUrl.protocol) || healthUrl.username || healthUrl.password || !['127.0.0.1', 'localhost', '[::1]'].includes(healthUrl.hostname)) return { error: 'A API não está em um endereço local permitido.' };
      healthUrl.pathname = '/plugins';
      healthUrl.search = '';
      const response = await fetch(healthUrl, { redirect: 'error', headers: { Accept: 'application/json', ...inventoryHeaders(runtime, process.env.ORBIT_RUNTIME_INVENTORY_SECRET) }, signal: AbortSignal.timeout(2200) });
      if (!response.ok) return { error: response.status === 401 || response.status === 403 ? 'A API recusou a identidade de inventário.' : `A API respondeu HTTP ${response.status}.` };
      const raw = await response.text();
      if (raw.length > 2_000_000) return { error: 'A resposta da API excedeu o limite permitido.' };
      const catalog = object(JSON.parse(raw));
      if (!Array.isArray(catalog.plugins)) return { error: 'A API respondeu sem um catálogo de plugins válido.' };
      const identity = object(catalog.runtime), core = object(identity.core);
      if (catalog.runtime !== undefined && (identity.id !== runtime || typeof core.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(core.version) || !Number.isSafeInteger(core.pluginApiVersion) || Number(core.pluginApiVersion) < 1)) {
        return { error: 'A identidade ou versão informada pela API diverge do ambiente consultado.' };
      }
      const observedCore = typeof core.version === 'string' ? { version: core.version, pluginApiVersion: Number(core.pluginApiVersion) } : undefined;
      const sourcePackageVersion = identity.sourcePackageVersion;
      if (sourcePackageVersion !== undefined && (typeof sourcePackageVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(sourcePackageVersion))) return { error: 'A API informou uma versão de pacote Core inválida.' };
      return { ...(observedCore ? { core: observedCore } : {}), ...(typeof sourcePackageVersion === 'string' ? { sourcePackageVersion } : {}), plugins: catalog.plugins.flatMap(value => {
        const plugin = object(value);
        if (!pluginIdentifier(plugin.id) || typeof plugin.version !== 'string') return [];
        return [{
          id: plugin.id,
          name: safeText(plugin.name, plugin.id),
          version: safeText(plugin.version, 'unknown'),
          parentPlugin: pluginIdentifier(plugin.parentPlugin) ? plugin.parentPlugin : null,
          ...(plugin.kind === 'metadata' ? {kind:'metadata'} : {}),
          enabled: typeof plugin.enabled === 'boolean' ? plugin.enabled : null,
          status: ['active', 'disabled', 'blocked'].includes(String(plugin.status)) ? plugin.status : 'unknown',
          dependencies: Array.isArray(plugin.dependencies) ? plugin.dependencies.filter(pluginIdentifier) : [],
          capabilities: Array.isArray(plugin.capabilities) ? plugin.capabilities.map(value => object(value).id).filter((id): id is string => typeof id === 'string' && /^[a-z][a-z0-9._:-]{0,159}$/.test(id)) : [],
        }];
      }) };
    } catch { return { error: 'Não foi possível consultar a API do ambiente.' }; }
  }

  private async environment(value: Item & { id: string },control:Awaited<ReturnType<typeof controlStatus>>=null): Promise<Item> {
    const path = typeof value.path === 'string' ? resolve(value.path) : '';
    const id = releaseId(value.id);
    const result: Item = {
      id, processApplicationId: value.id, name: releaseName(value.id, safeText(value.name, value.id)), upstream: id === 'prod' ? 'dev' : identifier(value.upstream) || undefined,
      protected: true, reason: 'Processos nativos disponíveis na plataforma. Publicação e recuperação legadas indisponíveis.',
      processManagementAvailable: value.monitoringOnly !== true && value.nativeReady === true,
      branch: safeText(value.branch, 'unknown'), port: typeof value.port === 'number' ? value.port : undefined,
      mode: 'development', executionMode: 'native', capabilities: this.capabilities, installed: null, services: [],
    };
    if (value.monitoringOnly === true) {
      const manifest = object(value.coreManifest);
      const [inventory, services] = await Promise.all([
        this.livePluginInventory(value.apiUrl, id),
        Promise.all([this.monitoringComponent('api',value.apiUrl), this.monitoringComponent('web',value.webUrl)]),
      ]);
      const sourceCore = typeof manifest.version === 'string' ? { version: manifest.version, pluginApiVersion: manifest.pluginApiVersion } : null;
      const sourcePackageVersion = typeof manifest.sourcePackageVersion === 'string' ? manifest.sourcePackageVersion : undefined;
      const current = inventory && 'plugins' in inventory ? inventory : null;
      const coreVersionAligned = current?.core && sourceCore ? current.core.version === sourceCore.version && current.core.pluginApiVersion === sourceCore.pluginApiVersion && (sourcePackageVersion === undefined || current.sourcePackageVersion === sourcePackageVersion) : null;
      return { ...result, processManagementAvailable: false, monitoringOnly: true, port:value.webPort, services,
        runtime: { core: current?.core ?? sourceCore, coreVersionSource: current?.core ? 'live' : sourceCore ? 'source' : undefined,
          sourcePackageVersion: current?.sourcePackageVersion ?? sourcePackageVersion, coreVersionAligned,
          ...(current ? {plugins:current.plugins,pluginInventorySource:'live',pluginInventoryObservedAt:new Date().toISOString()} : {pluginInventoryError:inventory&&'error' in inventory?inventory.error:undefined}),
        },
      };
    }
    if (!path.startsWith(projectsRoot)) return { ...result, error: 'Diretório fora do catálogo autorizado.' };
    if (id === 'prod') {
      try {
        await this.runtimeIdentity();
        result.protected = false;
        result.reason = 'Pipeline nativa habilitada para Workspace. A pré-verificação exige branch main e árvore Git limpa; publicação só ocorre após validações e confirmação.';
      } catch (error) {
        result.reason = error instanceof Error ? error.message : 'Identidade do Workspace não validada; pipeline bloqueada.';
      }
    }
    if (!result.port && typeof value.webUrl === 'string') {
      try { result.port = Number(new URL(value.webUrl).port) || 80; } catch { /* No URL contents exposed. */ }
    }
    try {
      result.head = revision(await this.git(path, ['rev-parse', 'HEAD']));
      result.branch = safeText(await this.git(path, ['branch', '--show-current']), 'unknown');
      result.dirty = Boolean(await this.git(path, ['status', '--porcelain', '--untracked-files=normal']));
    } catch { result.error = 'Metadados Git indisponíveis.'; }
    const configuration = typeof value.config === 'string' ? resolve(value.config) : resolve(path, '../data/config');
    if (configuration.startsWith(projectsRoot)) {
      try {
        const report = object(await json(join(configuration, 'runtime-compatibility.json')));
        const core = object(report.core);
        const snapshotPlugins = Array.isArray(report.plugins) ? report.plugins.flatMap(value => {
          const plugin = object(value);
          if (!pluginIdentifier(plugin.id) || typeof plugin.version !== 'string') return [];
          return [{ id: plugin.id, name: safeText(plugin.name, plugin.id), version: safeText(plugin.version, 'unknown'), parentPlugin: pluginIdentifier(plugin.parentPlugin) ? plugin.parentPlugin : null, enabled: typeof plugin.enabled === 'boolean' ? plugin.enabled : null, status: typeof plugin.enabled === 'boolean' ? plugin.enabled ? 'active' : 'disabled' : 'unknown', dependencies: Array.isArray(plugin.dependencies) ? plugin.dependencies.filter(pluginIdentifier) : [] }];
        }) : [];
        result.runtime = { core: typeof report.core === 'string' ? { version: safeText(report.core, 'unknown') } : {
          version: safeText(core.version, 'unknown'), pluginApiVersion: typeof core.pluginApiVersion === 'number' ? core.pluginApiVersion : undefined,
        }, coreVersionSource: 'snapshot', plugins: snapshotPlugins, compatibilityGeneratedAt: stamp(report.generatedAt), pluginInventorySource: 'snapshot', pendingBootstrap: false };
      } catch { result.runtime = { core: null, pendingBootstrap: true }; }
    }
    const inventory = await this.livePluginInventory(value.apiUrl, id);
    if (inventory && 'plugins' in inventory) result.runtime = { ...object(result.runtime), ...(inventory.core ? { core: inventory.core, coreVersionSource: 'live' } : {}), plugins: inventory.plugins, pluginInventorySource: 'live', pluginInventoryObservedAt: new Date().toISOString(), pluginInventoryError: undefined };
    else if (inventory) result.runtime = { ...object(result.runtime), pluginInventoryError: inventory.error };
    if (!object(result.runtime).core) {
      try {
        const manifest = object(await json(join(path, 'apps/api/core-version.json')));
        if (typeof manifest.version === 'string' && /^\d+\.\d+\.\d+$/.test(manifest.version)) {
          result.runtime = { ...object(result.runtime), core: { version: manifest.version, pluginApiVersion: typeof manifest.pluginApiVersion === 'number' ? manifest.pluginApiVersion : undefined }, coreVersionSource: 'source', pendingBootstrap: false };
        }
      } catch { /* Version remains unavailable when no versioned Core manifest exists. */ }
    }
    const configured = Array.isArray(value.components) ? value.components.map(item => object(item)) : [];
    const components = configured.length ? configured : ['api', 'web'].map(kind => ({
      kind, unit: `native-${value.id}-${kind}.service`,
    }));
    if(controlSelected()){
      result.protected=true;
      const host=control?.available?control.status.environments.find(row=>row.target===value.id):null;
      result.services=host?.processes.map(proc=>({name:proc.unit||value.id,state:proc.state,
        health:host.healthy?'healthy':host.running?'unhealthy':'unknown',runtime:'control'}))??[];
      result.processManagementAvailable=Boolean(result.processManagementAvailable && host?.actions.length);
      if(host?.running===false && Array.isArray(result.services) && !result.services.length)
        result.services=[{name:value.id,state:'inactive',health:'unknown',runtime:'control'}];
      result.reason=control?.available?'Processos sob responsabilidade do CONTROL.':'CONTROL indisponível. Ações de processo bloqueadas.';
    }else{
      result.services = (await Promise.all(components.map(component => this.component(
        component.unit,
        component.kind === 'api' ? value.apiUrl : component.kind === 'web' ? value.webUrl : undefined,
      )))).filter(Boolean);
    }
    if (id === 'prod') {
      try {
        const installed = object(await json(join(historyRoot, 'installed/prod.json')));
        if (revision(installed.head) && revision(installed.sourceHead) && stamp(installed.installedAt)) result.installed = installed;
      } catch { /* No native Workspace release has been recorded yet. */ }
    }
    return result;
  }

  private async writePlan(plan: Item & { id: string }) {
    const directory = join(historyRoot, 'plans');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const path = join(directory, `${plan.id}.json`);
    const temporary = `${path}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(plan, null, 2), { mode: 0o600, flag: 'wx' });
    await rename(temporary, path);
  }

  private async plan(target: unknown, actor: string, persist = true): Promise<Item> {
    if (target !== 'prod') throw new HttpException('A pipeline disponível tem como único destino Workspace (prod).', 400);
    const blockers: string[] = [];
    let sourceHead = '', targetHead = '', sourceBranch = '', targetBranch = '', dirty = false;
    try {
      await this.runtimeIdentity();
      [sourceHead, targetHead, sourceBranch, targetBranch] = await Promise.all([
        this.git(forgePath, ['rev-parse', 'HEAD']), this.git(workspacePath, ['rev-parse', 'HEAD']),
        this.git(forgePath, ['branch', '--show-current']), this.git(workspacePath, ['branch', '--show-current']),
      ]);
      const [sourceRoot, targetRoot, sourceChanges, targetChanges] = await Promise.all([
        this.git(forgePath, ['rev-parse', '--show-toplevel']), this.git(workspacePath, ['rev-parse', '--show-toplevel']),
        this.git(forgePath, ['status', '--porcelain', '--untracked-files=normal']), this.git(workspacePath, ['status', '--porcelain', '--untracked-files=normal']),
      ]);
      dirty = Boolean(sourceChanges || targetChanges);
      if (sourceBranch !== 'main' || targetBranch !== 'main') blockers.push('A origem Forge e o destino Workspace precisam estar na branch main.');
      if (dirty) blockers.push('O checkout contém alterações locais pendentes. Registre e revise essas alterações antes de preparar uma publicação.');
      if (sourceRoot !== targetRoot) blockers.push('Forge e Workspace não estão no mesmo checkout esperado do monorepo; a origem e o destino precisam ser revisados.');
      if (sourceHead !== targetHead) blockers.push('Forge e Workspace apontam para commits diferentes no checkout. Revise o estado do monorepo antes de publicar.');
    } catch (error) {
      if (error instanceof HttpException) blockers.push(typeof error.message === 'string' ? error.message : 'A identidade de runtime não corresponde ao catálogo autorizado.');
      else blockers.push('Não foi possível conferir branch, revisão e alterações locais dos diretórios autorizados.');
    }

    let core: Item | null = null, targetCore: Item | null = null;
    try {
      const candidate = object(await json(join(forgePath, 'apps/api/core-version.json')));
      if (typeof candidate.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(candidate.version)
        || typeof candidate.pluginApiVersion !== 'number' || typeof candidate.releaseFormat !== 'number') throw new Error('invalid');
      core = { version: candidate.version, pluginApiVersion: candidate.pluginApiVersion, releaseFormat: candidate.releaseFormat };
    } catch {
      blockers.push('O manifesto versionado do Core no Forge está ausente ou inválido.');
    }
    try {
      const candidate = object(await json(join(workspacePath, 'apps/api/core-version.json')));
      if (typeof candidate.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(candidate.version)
        || typeof candidate.pluginApiVersion !== 'number' || typeof candidate.releaseFormat !== 'number') throw new Error('invalid');
      targetCore = { version: candidate.version, pluginApiVersion: candidate.pluginApiVersion, releaseFormat: candidate.releaseFormat };
    } catch {
      blockers.push('O manifesto versionado do Core no Workspace está ausente ou inválido.');
    }

    try {
      const config = join(orbitRoot, 'workspace/data/config/runtime-compatibility.json');
      const report = object(await json(config));
      const current = object(report.core);
      if (typeof current.version !== 'string' || typeof current.pluginApiVersion !== 'number') {
        blockers.push('O relatório de compatibilidade atual do Workspace não contém uma versão verificável do Core.');
      } else if (core && current.pluginApiVersion !== core.pluginApiVersion) {
        blockers.push('A API de plugins candidata difere da API registrada para os plugins instalados no Workspace.');
      }
      if (!Array.isArray(report.plugins)) blockers.push('O catálogo instalado do Workspace não está disponível para validação de compatibilidade.');
      else if (core) {
        const version = (value: unknown) => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value) ? value.split('.').map(Number) : null;
        const compare = (left: number[], right: number[]) => left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
        for (const pluginValue of report.plugins) {
          const plugin = object(pluginValue), rule = object(plugin.coreCompatibility);
          const minimum = version(rule.minVersion), maximum = version(rule.maxExclusive);
          const candidate = version(core.version);
          if ((rule.minVersion !== undefined && !minimum) || (rule.maxExclusive !== undefined && !maximum)) {
            blockers.push('Há uma regra de compatibilidade de plugin inválida no relatório do Workspace.'); break;
          }
          if (candidate && ((minimum && compare(candidate, minimum) < 0) || (maximum && compare(candidate, maximum) >= 0)
            || (typeof rule.pluginApiVersion === 'number' && rule.pluginApiVersion !== core.pluginApiVersion))) {
            blockers.push(`O plugin ${safeText(plugin.id, 'sem identificação')} não é compatível com o Core candidato.`);
          }
        }
      }
    } catch {
      blockers.push('O relatório de compatibilidade atual do Workspace está indisponível.');
    }

    if (core && targetCore && core.pluginApiVersion !== targetCore.pluginApiVersion) blockers.push('Forge e Workspace declaram APIs de plugin incompatíveis.');

    if(controlSelected())blockers.push('Publicação exige autorização global e transição pelo CONTROL.');
    const plan = {
      id: randomUUID(), target: 'prod', source: 'dev', actor: identifier(actor) || 'local-control',
      createdAt: new Date().toISOString(), sourceHead, targetHead, sourceBranch, targetBranch, dirty, core, targetCore,
      blockers: [...new Set(blockers)], ready: blockers.length === 0,
      steps: ['Conferir identidade, branch main e árvore Git limpa', 'Verificar commits e manifestos do Core', 'shared check --runtime prod', 'Lint e build do Workspace', 'Revalidar checkout antes do restart', 'Reiniciar API e Web do Workspace', 'Confirmar healthchecks de API e Web'],
    };
    if (persist) await this.writePlan(plan);
    return plan;
  }

  private async writeJob(job: Item & { id: string }) {
    const directory = join(historyRoot, 'jobs');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const path = join(directory, `${job.id}.json`);
    const temporary = `${path}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(job, null, 2), { mode: 0o600 });
    await rename(temporary, path);
  }

  private redact(value: string) {
    let safe = value.replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
      .replace(/(password|passwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|authorization)(\s*[=:]\s*)([^\s,;]+)/gi, '$1$2[REDACTED]');
    for (const [name, secret] of Object.entries(process.env)) {
      if (secret && secret.length >= 8 && /secret|token|password|credential|private[_-]?key/i.test(name)) safe = safe.split(secret).join('[REDACTED]');
    }
    // eslint-disable-next-line no-control-regex
    return safe.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').slice(0, 2000);
  }

  private async pipelineLog(jobId: string, message: string) {
    const directory = join(historyRoot, 'logs');
    const path = join(directory, `${jobId}.log`);
    let size = 0;
    try { size = statSync(path).size; } catch { /* First write. */ }
    if (size >= 2 * 1024 * 1024) return;
    appendFileSync(path, `[${new Date().toISOString()}] ${this.redact(message)}\n`, { encoding: 'utf8', mode: 0o600 });
  }

  private async pipelineEvent(job: Item & { id: string }, message: string, stage?: string, status?: string) {
    const now = new Date().toISOString();
    job.updatedAt = now;
    if (stage) job.stage = stage;
    if (status) job.status = status;
    const events = Array.isArray(job.events) ? job.events as Item[] : [];
    events.push({ at: now, ...(stage ? { stage } : {}), message: this.redact(message) });
    if (events.length > 300) events.splice(0, events.length - 300);
    job.events = events;
    await this.pipelineLog(job.id, message);
    await this.writeJob(job);
  }

  private async runCommand(job: Item & { id: string }, label: string, command: string, args: string[], cwd: string, timeoutMs: number) {
    await this.pipelineEvent(job, `Executando: ${label}`, String(job.stage));
    await this.pipelineLog(job.id, `$ ${label}`);
    const safeEnvironment: NodeJS.ProcessEnv = {
      PATH: process.env.PATH || '/home/meada/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin',
      HOME: '/home/meada', CI: '1', NODE_ENV: 'production',
      API_PORT: '4000', API_URL: 'http://127.0.0.1:4000', ORBIT_API_PROXY_URL: 'http://127.0.0.1:4000',
      NEXT_PUBLIC_API_URL: '',
    };
    await new Promise<void>((resolveRun, rejectRun) => {
      const child = spawn(command, args, { cwd, env: safeEnvironment, stdio: ['ignore', 'pipe', 'pipe'] });
      let settled = false, killTimer: NodeJS.Timeout | undefined;
      const timeout = setTimeout(() => {
        child.kill('SIGTERM');
        killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
      }, timeoutMs);
      const output = (stream: NodeJS.ReadableStream) => {
        const lines = createInterface({ input: stream });
        lines.on('line', line => { void this.pipelineLog(job.id, line); });
      };
      if (child.stdout) output(child.stdout);
      if (child.stderr) output(child.stderr);
      child.once('error', error => {
        if (settled) return; settled = true; clearTimeout(timeout); if (killTimer) clearTimeout(killTimer);
        rejectRun(new Error(`Não foi possível iniciar ${label}: ${error.message}`));
      });
      child.once('close', code => {
        if (settled) return; settled = true; clearTimeout(timeout); if (killTimer) clearTimeout(killTimer);
        if (code === 0) resolveRun(); else rejectRun(new Error(`${label} encerrou com código ${code ?? 'indeterminado'}. Consulte o log da etapa.`));
      });
    });
    await this.pipelineEvent(job, `Concluído: ${label}`, String(job.stage));
  }

  private async healthy(url: string) {
    try { const response = await fetch(url, { signal: AbortSignal.timeout(1800), cache: 'no-store' }); return response.status === 200; }
    catch { return false; }
  }

  private async waitForHealth(job: Item & { id: string }, label: string, url: string) {
    const deadline = Date.now() + 45_000;
    while (Date.now() < deadline) {
      if (await this.healthy(url)) { await this.pipelineLog(job.id, `${label}: HTTP 200`); return; }
      await new Promise(resolveWait => setTimeout(resolveWait, 1500));
    }
    throw new Error(`${label} não respondeu HTTP 200 após o restart. Não houve rollback automático.`);
  }

  private async startPipeline(plan: Item, actor: string, operation: 'check' | 'update') {
    if (this.activeReleases.has('prod')) throw new HttpException('Já existe uma operação de produção em andamento.', 409);
    const id = randomUUID();
    const job: Item & { id: string } = {
      id, target: 'prod', operation, status: 'queued', stage: 'preflight', nativePipeline: true,
      sourceHead: plan.sourceHead, targetHead: plan.targetHead, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      events: [], actor: identifier(actor) || 'local-control',
    };
    this.activeReleases.add('prod');
    try {
      await this.writeJob(job);
      await mkdir(join(historyRoot, 'logs'), { recursive: true, mode: 0o700 });
      await this.pipelineEvent(job, operation === 'check' ? 'Iniciando validação do Workspace.' : 'Pipeline Forge → Workspace iniciado após a confirmação do usuário.', 'preflight', 'running');
      void this.executePipeline(job, plan, operation).finally(() => this.activeReleases.delete('prod'));
      return job;
    } catch (error) {
      this.activeReleases.delete('prod');
      throw error;
    }
  }

  private async executePipeline(job: Item & { id: string }, plan: Item, operation: 'check' | 'update') {
    const lockPath = join(historyRoot, 'locks', 'native-prod.lock');
    let lock: Awaited<ReturnType<typeof open>> | undefined;
    let published = false;
    try {
      await mkdir(join(historyRoot, 'locks'), { recursive: true, mode: 0o700 });
      lock = await open(lockPath, 'wx', 0o600);
      await lock.writeFile(job.id, 'utf8');
      let current = await this.plan('prod', String(job.actor), false);
      if (current.ready !== true || current.sourceHead !== plan.sourceHead || current.targetHead !== plan.targetHead) {
        const blockers = Array.isArray(current.blockers) ? current.blockers.join(' ') : 'O checkout mudou após a preparação.';
        throw Object.assign(new Error(`Pré-verificação bloqueada: ${blockers}`), { blocked: true });
      }

      await this.pipelineEvent(job, `Forge: ${String(plan.sourceHead)} · Core ${String(object(plan.core).version || '—')}`, 'repository');
      await this.pipelineEvent(job, `Workspace: ${String(plan.targetHead)} · Core ${String(object(plan.targetCore).version || '—')}`, 'repository');
      await this.pipelineLog(job.id, 'Os diretórios permanecem distintos; nenhuma cópia de Forge sobre Workspace será realizada.');
      await this.runCommand(job, 'git show --stat --oneline HEAD', 'git', ['-C', orbitRoot, 'show', '--stat', '--oneline', 'HEAD'], orbitRoot, 10_000);

      await this.pipelineEvent(job, 'Validando projeções compartilhadas para runtime prod.', 'build');
      await this.runCommand(job, 'shared check --runtime prod', process.execPath, ['tools/orbit/cli.mjs', 'shared', 'check', '--runtime', 'prod'], orbitRoot, 120_000);

      await this.pipelineEvent(job, 'Executando lint e build do Workspace.', 'tests');
      await this.runCommand(job, 'npm run lint', 'npm', ['run', 'lint'], workspacePath, 15 * 60_000);
      await this.runCommand(job, 'npm run build', 'npm', ['run', 'build'], workspacePath, 20 * 60_000);

      current = await this.plan('prod', String(job.actor), false);
      if (current.ready !== true || current.sourceHead !== plan.sourceHead || current.targetHead !== plan.targetHead) {
        throw Object.assign(new Error('O repositório mudou durante a validação. O restart foi bloqueado.'), { blocked: true });
      }
      await this.pipelineEvent(job, 'Revalidação concluída: branch main, árvore limpa e commits inalterados.', 'recheck');
      if (operation === 'check') {
        await this.pipelineEvent(job, 'Validações concluídas; nenhuma unidade foi reiniciada.', 'complete', 'success');
        return;
      }

      if(controlSelected())throw Object.assign(new Error('CONTROL selecionado. Publicação local bloqueada.'),{blocked:true});
      // The production path is already workspace/app in this checkout. Restart only the exact two approved units.
      await this.pipelineEvent(job, 'Reiniciando a API allowlisted do Workspace.', 'restart');
      published = true;
      if(controlSelected())throw Object.assign(new Error('Transferência ao CONTROL em curso.'),{blocked:true});
      await this.runCommand(job, 'systemctl --user restart native-orbit-api.service', 'systemctl', ['--user', 'restart', 'native-orbit-api.service'], orbitRoot, 90_000);
      await this.pipelineEvent(job, 'Reiniciando o frontend allowlisted do Workspace.', 'restart');
      if(controlSelected())throw Object.assign(new Error('Transferência ao CONTROL em curso.'),{blocked:true});
      await this.runCommand(job, 'systemctl --user restart native-orbit-web.service', 'systemctl', ['--user', 'restart', 'native-orbit-web.service'], orbitRoot, 90_000);

      await this.pipelineEvent(job, 'Aguardando saúde da API e do frontend do Workspace.', 'verify');
      await this.waitForHealth(job, 'API Workspace', 'http://127.0.0.1:4000/health');
      await this.waitForHealth(job, 'Web Workspace', 'http://127.0.0.1:3000/');

      const installed = {
        head: String(plan.targetHead), sourceHead: String(plan.sourceHead), core: plan.core,
        installedAt: new Date().toISOString(), jobId: job.id,
      };
      const markerDirectory = join(historyRoot, 'installed');
      await mkdir(markerDirectory, { recursive: true, mode: 0o700 });
      const marker = join(markerDirectory, 'prod.json'), temporary = `${marker}.${process.pid}.tmp`;
      await writeFile(temporary, JSON.stringify(installed, null, 2), { mode: 0o600 });
      await rename(temporary, marker);
      await this.pipelineEvent(job, 'Versão validada e registrada no estado privado do Workspace; nenhum banco foi alterado.', 'complete', 'success');
    } catch (error) {
      const blocked = Boolean((error as Error & { blocked?: boolean }).blocked);
      const message = error instanceof Error ? error.message : 'Falha desconhecida na pipeline.';
      await this.pipelineEvent(job, `${blocked ? 'Bloqueado' : 'Falha'}: ${message}${published ? ' A unidade de produção já foi reiniciada; o Workspace não executa rollback automático.' : ' O restart não foi iniciado.'}`, String(job.stage || 'preflight'), blocked ? 'blocked' : 'failed');
    } finally {
      if (lock) {
        await lock.close().catch(() => undefined);
        try { if ((await readFile(lockPath, 'utf8')) === job.id) await unlink(lockPath); } catch { /* Leave uncertain ownership untouched. */ }
      }
    }
  }

  private async savedPlan(id: unknown): Promise<Item> {
    if (typeof id !== 'string' || !uuid.test(id)) throw new HttpException('Identificador de plano inválido.', 400);
    try { return object(await json(join(historyRoot, 'plans', `${id}.json`))); }
    catch { throw new HttpException('Plano inexistente ou expirado.', 404); }
  }

  private async job(id: string): Promise<Item> {
    if (!uuid.test(id)) throw new HttpException('Identificador inválido.', 400);
    let source: Item;
    try { source = object(await json(join(historyRoot, 'jobs', `${id}.json`))); }
    catch { throw new HttpException('Operação histórica não encontrada.', 404); }
    if (source.nativePipeline === true) {
      const active = this.activeReleases.has('prod') && ['queued', 'running'].includes(String(source.status));
      if (!active && ['queued', 'running'].includes(String(source.status))) return {
        ...source, status: 'interrupted', originalStatus: source.status, readOnly: true,
        events: [...(Array.isArray(source.events) ? source.events : []), { at: new Date().toISOString(), stage: 'interrupted', message: 'A API do Workspace reiniciou; a pipeline não foi retomada automaticamente.' }],
      };
      return source;
    }
    const known = ['queued', 'running', 'success', 'failed', 'blocked', 'recovery_required', 'interrupted', 'recovered'];
    const oldStatus = known.includes(String(source.status)) ? String(source.status) : 'unknown';
    const active = ['running', 'queued'].includes(oldStatus);
    const result: Item = {
      id, target: identifier(source.target), operation: ['check', 'update', 'recover'].includes(String(source.operation)) ? source.operation : 'unknown',
      status: active ? 'interrupted' : oldStatus, originalStatus: oldStatus, historical: true, readOnly: true,
      createdAt: stamp(source.createdAt), updatedAt: stamp(source.updatedAt),
      events: [{ at: stamp(source.updatedAt) || stamp(source.createdAt), message: active
        ? 'Operação anterior; execução não retomada pelo controlador nativo.'
        : 'Registro histórico preservado. Consulte o arquivo local original para os detalhes.' }],
    };
    const backup = object(source.backup);
    if (typeof backup.file === 'string' && basename(backup.file) === backup.file && /^[a-zA-Z0-9._-]+\.dump$/.test(backup.file) && typeof backup.sha256 === 'string' && /^[a-f0-9]{64}$/.test(backup.sha256)) result.backup = { file: backup.file, sha256: backup.sha256 };
    return result;
  }

  private async jobs(): Promise<Item[]> {
    let files: string[];
    try { files = await readdir(join(historyRoot, 'jobs')); } catch { return []; }
    const jobs = await Promise.all(files.filter(file => file.endsWith('.json') && uuid.test(file.slice(0, -5))).slice(0, 1000).map(file => this.job(file.slice(0, -5)).catch(() => null)));
    return jobs.filter((job): job is Item => job !== null).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 100);
  }

  async handle(path: string, method: string, actor?: string, body?: Record<string, unknown>, _authorization = ''): Promise<unknown> {
    void _authorization;
    const route = path.split('?')[0];
    if (method === 'GET' && route === '/health') return { status: 'ok', runtime: 'native', capabilities: this.capabilities };
    if (method === 'GET' && route === '/capabilities') return this.capabilities;
    if (method === 'GET' && route === '/environments') {
      const control=await controlStatus();
      let environments: Item[];
      try { environments = await Promise.all((await this.catalog()).map(item => this.environment(item,control))); }
      catch { throw new HttpException('Catálogo de ambientes indisponível.', 503); }
      return { environments, jobs: await this.jobs(), capabilities: this.capabilities, supervisor:controlSummary(control) };
    }
    if (method === 'GET' && route === '/jobs') return { jobs: await this.jobs(), capabilities: this.capabilities };
    const match = /^\/jobs\/([a-f0-9-]{36})(\/log)?$/i.exec(route);
    if (method === 'GET' && match) {
      const job = await this.job(match[1]);
      if (match[2]) {
        if (job.nativePipeline === true) {
          try {
            const path = join(historyRoot, 'logs', `${match[1]}.log`), info = await stat(path);
            const raw = await readFile(path, 'utf8');
            return { log: raw.slice(-2 * 1024 * 1024), historical: false, readOnly: true, truncated: info.size > 2 * 1024 * 1024 };
          } catch { return { log: '', historical: false, readOnly: true }; }
        }
        return { log: 'Logs brutos históricos permanecem no disco local e não são expostos pelo controlador nativo para preservar credenciais.', historical: true, readOnly: true };
      }
      return job;
    }
    if (method === 'POST' && route === '/plans') {
      if (!body || Object.keys(body).some(key => key !== 'target')) throw new HttpException('Plano inválido.', 400);
      return this.plan(body.target, actor || '');
    }
    if (method === 'POST' && route === '/jobs') {
      if (!body || Object.keys(body).some(key => !['target', 'operation', 'planId'].includes(key))) throw new HttpException('Operação inválida.', 400);
      if (body.target !== 'prod' || !['check', 'update'].includes(String(body.operation))) {
        throw new HttpException('A pipeline permitida é Forge → Workspace (prod), com operação check ou update.', 400);
      }
      const operation = body.operation as 'check' | 'update';
      if(operation==='update' && controlSelected())
        throw new HttpException('A publicação via CONTROL aguarda autorização global.',409);
      const plan = operation === 'update' ? await this.savedPlan(body.planId) : await this.plan('prod', actor || '');
      if (plan.target !== 'prod') throw new HttpException('O plano não corresponde ao destino Workspace.', 409);
      if (operation === 'update' && (plan.ready !== true || !Array.isArray(plan.blockers) || plan.blockers.length)) {
        throw new HttpException({ message: 'Pipeline bloqueado na pré-verificação. Nenhuma unidade do Workspace foi reiniciada.', blockers: plan.blockers || ['Plano indisponível'], capabilities: this.capabilities }, 409);
      }
      return this.startPipeline(plan, actor || '', operation);
    }
    if (method === 'POST' && /^\/jobs\/[a-f0-9-]{36}\/recover$/i.test(route)) {
      throw new HttpException({ message: 'Recuperação automática não está habilitada no runtime nativo. Nenhum dado foi restaurado.', capabilities: this.capabilities }, 501);
    }
    throw new HttpException('Recurso de atualização inexistente.', 404);
  }
}
