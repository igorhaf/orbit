import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const APPLICATION_IDS = ['orbit', 'orbit-dev', 'gastro-oceanica', 'rumo'] as const;
const RESERVED_ARCHIVED_IDS = new Set(['safdoulas', 'suinda', 'adope']);
export type Action = 'start' | 'stop' | 'restart';
export type Application = {
  id: string; name: string; path: string; webUrl: string; apiUrl: string;
  apiPort: number; webPort: number; family: 'orbit' | 'adope'; nativeReady: boolean;
  monitoringOnly?: boolean;
  components: Array<{ kind: 'api' | 'web'; unit: string; envFile: string }>;
};
export type Registry = { phase: 'migration' | 'native'; applications: Application[] };

export function readRegistry(): Registry {
  const root = resolve(process.env.ORBIT_ROOT_DIR || resolve(process.cwd(), '../../../..'));
  const path = process.env.ORBIT_ENVIRONMENT_CATALOG || resolve(root, 'workspace/app/apps/api/config/environment-catalog.json');
  const result = JSON.parse(readFileSync(path, 'utf8')) as Registry;
  if (!['migration', 'native'].includes(result.phase)) throw new Error('Fase inválida');
  if (!Array.isArray(result.applications) || result.applications.length < APPLICATION_IDS.length || result.applications.length > 100) throw new Error('Registro de aplicações inválido');
  const ids = new Set<string>();
  for (const app of result.applications) {
    const known = (APPLICATION_IDS as readonly string[]).includes(app.id);
    if (RESERVED_ARCHIVED_IDS.has(app.id) || ids.has(app.id) || !known && !isGeneratedProduct(root, app)) throw new Error('Aplicação inválida no registro');
    ids.add(app.id);
    if (app.monitoringOnly === true && app.nativeReady !== false) throw new Error('Aplicações somente de monitoramento não podem habilitar ações nativas');
    if (!Array.isArray(app.components) || app.components.length !== 2 || new Set(app.components.map(c => c.kind)).size !== 2) throw new Error('Componentes de aplicação inválidos');
    for (const component of app.components) {
      const expected = `native-${app.id}-${component.kind}.service`;
      if (!['api', 'web'].includes(component.kind) || component.unit !== expected) throw new Error('Unidade fora da lista permitida');
    }
  }
  for (const app of generatedProducts(root, ids)) result.applications.push(app);
  return result;
}

function generatedProducts(root: string, registered: Set<string>): Application[] {
  const products = resolve(root, 'products');
  try {
    if (!lstatSync(products).isDirectory() || lstatSync(products).isSymbolicLink()) return [];
    return readdirSync(products, { withFileTypes: true }).flatMap(entry => {
      const id = entry.name;
      if (!entry.isDirectory() || entry.isSymbolicLink() || registered.has(id) || RESERVED_ARCHIVED_IDS.has(id) || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) return [];
      const directory = resolve(products, id), profilePath = resolve(directory, 'product.profile.json');
      try {
        const directoryStat = lstatSync(directory), profileStat = lstatSync(profilePath);
        if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink() || !profileStat.isFile() || profileStat.isSymbolicLink() || profileStat.size > 2_000_000) return [];
        const profile = JSON.parse(readFileSync(profilePath, 'utf8')) as { id?: string; name?: string; app?: string; basedOn?: string; coreValidationEnvironment?: string; aiPolicy?: string; aiCodeDevelopment?: boolean; ports?: { web?: number; api?: number }; plugins?: { enabled?: string[] } };
        const web = profile.ports?.web, api = profile.ports?.api;
        if (profile.id !== id || !profile.name || profile.app !== `products/${id}/app` || !Number.isInteger(web) || !Number.isInteger(api) || web! < 1024 || web! > 65535 || api! < 1024 || api! > 65535 || web === api ||
            profile.basedOn !== 'prod' || profile.coreValidationEnvironment !== 'core' || profile.aiPolicy !== 'assistive-only' || profile.aiCodeDevelopment !== false ||
            profile.plugins?.enabled?.includes('codex-ide') || profile.plugins?.enabled?.includes('software-development')) return [];
        return [{
          id, name: profile.name, path: profile.app,
          webUrl: `http://127.0.0.1:${web}`, apiUrl: `http://127.0.0.1:${api}/health`,
          webPort: web!, apiPort: api!, family: 'orbit' as const, nativeReady: false, monitoringOnly: true,
          components: [
            { kind: 'web' as const, unit: `native-${id}-web.service`, envFile: '' },
            { kind: 'api' as const, unit: `native-${id}-api.service`, envFile: '' },
          ],
        }];
      } catch { return []; }
    });
  } catch { return []; }
}

function isGeneratedProduct(root: string, app: Application): boolean {
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(app.id) || app.monitoringOnly !== true || app.nativeReady !== false) return false;
  const products = resolve(root, 'products');
  const directory = resolve(products, app.id);
  if (!directory.startsWith(`${products}/`)) return false;
  try {
    const profilePath = resolve(directory, 'product.profile.json');
    if (readFileSync(profilePath, 'utf8').length > 2_000_000) return false;
    const profile = JSON.parse(readFileSync(profilePath, 'utf8')) as { id?: string; name?: string; app?: string; basedOn?: string; coreValidationEnvironment?: string; aiPolicy?: string; aiCodeDevelopment?: boolean; ports?: { web?: number; api?: number }; plugins?: { enabled?: string[] } };
    return profile.id === app.id && profile.name === app.name && profile.app === `products/${app.id}/app` &&
      profile.basedOn === 'prod' && profile.coreValidationEnvironment === 'core' && profile.aiPolicy === 'assistive-only' && profile.aiCodeDevelopment === false &&
      Number.isInteger(profile.ports?.web) && Number.isInteger(profile.ports?.api) &&
      app.path === profile.app && app.webPort === profile.ports!.web && app.apiPort === profile.ports!.api &&
      app.webUrl === `http://127.0.0.1:${profile.ports!.web}` && app.apiUrl === `http://127.0.0.1:${profile.ports!.api}/health` &&
      !profile.plugins?.enabled?.includes('codex-ide') && !profile.plugins?.enabled?.includes('software-development');
  } catch { return false; }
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
