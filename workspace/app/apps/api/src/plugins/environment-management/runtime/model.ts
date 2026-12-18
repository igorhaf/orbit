import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const APPLICATION_IDS = ['orbit', 'orbit-dev', 'gastro-oceanica', 'rumo'] as const;
const RESERVED_ARCHIVED_IDS = new Set(['safdoulas', 'suinda', 'adope']);
const RESERVED_PRODUCT_IDS = new Set([...RESERVED_ARCHIVED_IDS, 'core', 'control', 'forge', 'workspace', 'dev', 'prod', ...APPLICATION_IDS]);
export type Action = 'start' | 'stop' | 'restart';
export type Application = {
  id: string; name: string; path: string; webUrl: string; apiUrl: string;
  apiPort: number; webPort: number; family: 'orbit' | 'adope'; nativeReady: boolean;
  monitoringOnly?: boolean;
  coreManifest?: { sourcePackageVersion: string; version: string; pluginApiVersion: number };
  components: Array<{ kind: 'api' | 'web'; unit: string; envFile: string }>;
};
export type Registry = { phase: 'migration' | 'native'; applications: Application[] };

export function readRegistry(
  root = resolve(process.env.ORBIT_ROOT_DIR || resolve(process.cwd(), '../../../..')),
  path = process.env.ORBIT_ENVIRONMENT_CATALOG || resolve(root, 'workspace/app/apps/api/config/environment-catalog.json'),
): Registry {
  const result = JSON.parse(readFileSync(path, 'utf8')) as Registry;
  if (!['migration', 'native'].includes(result.phase)) throw new Error('Fase inválida');
  if (!Array.isArray(result.applications) || result.applications.length < APPLICATION_IDS.length || result.applications.length > 100) throw new Error('Registro de aplicações inválido');
  const ids = new Set<string>();
  const ports = new Set<number>();
  for (const app of result.applications) {
    const known = (APPLICATION_IDS as readonly string[]).includes(app.id);
    const generated = known ? null : generatedProduct(root, app.id);
    if (RESERVED_ARCHIVED_IDS.has(app.id) || ids.has(app.id) || !known && !isGeneratedProduct(generated, app)) throw new Error('Aplicação inválida no registro');
    if (generated) app.coreManifest = generated.coreManifest;
    ids.add(app.id);
    if (![app.apiPort, app.webPort].every(port => Number.isInteger(port) && port >= 1024 && port <= 65535 && !ports.has(port)) || app.apiPort === app.webPort) throw new Error('Portas de aplicação inválidas ou duplicadas');
    ports.add(app.apiPort); ports.add(app.webPort);
    if (app.monitoringOnly === true && app.nativeReady !== false) throw new Error('Aplicações somente de monitoramento não podem habilitar ações nativas');
    if (!Array.isArray(app.components) || app.components.length !== 2 || new Set(app.components.map(c => c.kind)).size !== 2) throw new Error('Componentes de aplicação inválidos');
    for (const component of app.components) {
      const expected = `native-${app.id}-${component.kind}.service`;
      if (!['api', 'web'].includes(component.kind) || component.unit !== expected) throw new Error('Unidade fora da lista permitida');
    }
  }
  for (const app of generatedProducts(root, ids)) {
    if (ports.has(app.webPort) || ports.has(app.apiPort)) continue;
    ports.add(app.webPort); ports.add(app.apiPort);
    result.applications.push(app);
  }
  return result;
}

type ProductProfile = {
  id: string; name: string; app: string; basedOn: string; coreValidationEnvironment: string;
  aiPolicy: string; aiCodeDevelopment: boolean; ports: { web: number; api: number }; plugins?: { enabled?: string[] };
};

function productFile(directory: string, path: string): string {
  let current = directory;
  for (const part of path.split('/')) {
    current = resolve(current, part);
    const info = lstatSync(current);
    if (info.isSymbolicLink()) throw new Error('Caminho simbólico de produto');
  }
  const info = lstatSync(current);
  if (!info.isFile() || info.size > 2_000_000) throw new Error('Metadado de produto inválido');
  return current;
}

function readProductMetadata<T>(directory: string, path: string): T {
  return JSON.parse(readFileSync(productFile(directory, path), 'utf8')) as T;
}

function generatedProduct(root: string, id: string): Application | null {
  if (RESERVED_PRODUCT_IDS.has(id) || id.length > 48 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) return null;
  const directory = resolve(root, 'products', id);
  try {
    const products = lstatSync(resolve(root, 'products')), product = lstatSync(directory);
    if (!products.isDirectory() || products.isSymbolicLink() || !product.isDirectory() || product.isSymbolicLink()) return null;
    const profile = readProductMetadata<ProductProfile>(directory, 'product.profile.json');
    const { web, api } = profile.ports ?? {};
    if (profile.id !== id || typeof profile.name !== 'string' || !profile.name.trim() || profile.app !== `products/${id}/app` || !Number.isInteger(web) || !Number.isInteger(api) || web < 1024 || web > 65535 || api < 1024 || api > 65535 || web === api ||
        profile.basedOn !== 'core' || profile.coreValidationEnvironment !== 'core' || profile.aiPolicy !== 'assistive-only' || profile.aiCodeDevelopment !== false ||
        profile.plugins?.enabled?.includes('codex-ide') || profile.plugins?.enabled?.includes('software-development')) return null;
    const host = readProductMetadata<{ runtimeId?: string; coreVersion?: string; coreApiVersion?: { version?: string; pluginApiVersion?: number } }>(directory, 'app/apps/api/core-host-version.json');
    const manifest = readProductMetadata<{ format?: number; coreVersion?: string; coreApiVersion?: unknown; plugins?: Array<{ id?: string }> }>(directory, 'app/plugins/manifest.json');
    const packageFiles = ['app/package.json', 'app/apps/api/package.json', 'app/apps/web/package.json'];
    for (const path of packageFiles) if (!readProductMetadata<{name?: string}>(directory, path).name) return null;
    productFile(directory, 'app/apps/api/src/main.ts');
    productFile(directory, 'app/apps/web/app/page.tsx');
    if (host.runtimeId !== undefined && host.runtimeId !== id || typeof host.coreVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(host.coreVersion) || typeof host.coreApiVersion?.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(host.coreApiVersion.version) || !Number.isSafeInteger(host.coreApiVersion.pluginApiVersion) || Number(host.coreApiVersion.pluginApiVersion) < 1 || manifest.format !== 1 || manifest.coreVersion !== host.coreVersion || JSON.stringify(manifest.coreApiVersion) !== JSON.stringify(host.coreApiVersion) || !Array.isArray(manifest.plugins)) return null;
    const enabled = profile.plugins?.enabled ?? [];
    if (manifest.plugins.some(plugin => typeof plugin.id !== 'string' || !enabled.includes(plugin.id)) || new Set(manifest.plugins.map(plugin => plugin.id)).size !== enabled.length) return null;
    return {
      id, name: profile.name, path: profile.app, webUrl: `http://127.0.0.1:${web}`, apiUrl: `http://127.0.0.1:${api}/health`, webPort: web, apiPort: api,
      family: 'orbit', nativeReady: false, monitoringOnly: true,
      coreManifest: { sourcePackageVersion: host.coreVersion, version: host.coreApiVersion.version, pluginApiVersion: Number(host.coreApiVersion.pluginApiVersion) },
      components: [{ kind: 'web', unit: `native-${id}-web.service`, envFile: '' }, { kind: 'api', unit: `native-${id}-api.service`, envFile: '' }],
    };
  } catch { return null; }
}

function generatedProducts(root: string, registered: Set<string>): Application[] {
  try {
    return readdirSync(resolve(root, 'products'), { withFileTypes: true }).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(entry => {
      if (!entry.isDirectory() || entry.isSymbolicLink() || registered.has(entry.name)) return [];
      const app = generatedProduct(root, entry.name);
      return app ? [app] : [];
    });
  } catch { return []; }
}

function isGeneratedProduct(generated: Application | null, app: Application): boolean {
  return Boolean(generated && app.monitoringOnly === true && app.nativeReady === false && app.name === generated.name && app.path === generated.path && app.webPort === generated.webPort && app.apiPort === generated.apiPort && app.webUrl === generated.webUrl && app.apiUrl === generated.apiUrl);
}

/** Core is a validation environment; all other project IDs come from provisioned applications. */
export function projectEnvironmentIds(root = resolve(process.env.ORBIT_ROOT_DIR || resolve(process.cwd(), '../../../..')), registry = readRegistry(root)): string[] {
  const ordered = ['core', 'rumo', 'gastro-oceanica', 'orbit', 'orbit-dev'];
  const available = registry.applications.filter(app => {
    if (app.id === 'orbit' || app.id === 'orbit-dev' || app.monitoringOnly) return true;
    if (app.path !== `products/${app.id}/app`) return false;
    try {
      const product = resolve(root, 'products', app.id);
      if (!lstatSync(product).isDirectory() || lstatSync(product).isSymbolicLink()) return false;
      return Boolean(readProductMetadata<{version?: string}>(product, 'app/apps/api/core-version.json').version && readProductMetadata<{name?: string}>(product, 'app/apps/api/package.json').name);
    } catch { return false; }
  });
  const ids = new Set(['core', ...available.map(app => app.id)]);
  return [...ordered.filter(id => ids.delete(id)), ...[...ids].sort()];
}

export function validAction(value: unknown): value is Action {
  return value === 'start' || value === 'stop' || value === 'restart';
}

export function numeric(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n < Number.MAX_SAFE_INTEGER ? n : 0;
}

export function parseProperties(output: string): Record<string, string>[] {
  return output.trim().split(/\n\n+/).filter(Boolean).map(block => Object.fromEntries(block.split('\n').filter(x => x.includes('=')).map(line => {
    const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1)];
  })));
}

export function parseBytes(input: string): number {
  const match = input.trim().match(/^([\d.]+)\s*(B|kB|MB|GB|TB|KiB|MiB|GiB|TiB)?$/i);
  if (!match) return 0;
  const unit = (match[2] || 'B').toLowerCase();
  const units: Record<string, number> = { b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 2 ** 10, mib: 2 ** 20, gib: 2 ** 30, tib: 2 ** 40 };
  return numeric(Number(match[1]) * units[unit]);
}
