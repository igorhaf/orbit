import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

type Entry = { id: string; name?: string; parentPlugin?: string | null; version: string; kind: string; dependencies: string[]; coreCompatibility: { minVersion: string; maxExclusive: string; pluginApiVersion: number }; capabilities: unknown[]; permissions: unknown[]; actions: unknown[]; services?: unknown[]; contributions: object; files: Record<string, string> };
const semver = /^\d+\.\d+\.\d+$/;
const compare = (a: string, b: string) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0]-y[0] || x[1]-y[1] || x[2]-y[2]; };

/** Metadata contributions only. No action or service is executed by this host. */
export class PluginRegistry {
  private readonly definitions = new Map<string, Entry>();
  constructor(root: string, expected: { version: string; pluginApiVersion: number }, coreVersion: string) {
    const manifest = JSON.parse(readFileSync(join(root, 'plugins/manifest.json'), 'utf8'));
    if (manifest.format !== 1 || manifest.coreVersion !== coreVersion || JSON.stringify(manifest.coreApiVersion) !== JSON.stringify(expected) || !Array.isArray(manifest.plugins)) throw new Error('Invalid plugin manifest or Core version');
    for (const p of manifest.plugins as Entry[]) {
      if (!p || !/^[a-z][a-z0-9._-]*$/.test(p.id) || this.definitions.has(p.id) || p.kind !== 'metadata' || !semver.test(p.version) || !Array.isArray(p.dependencies) || !Array.isArray(p.actions) || p.actions.length || (p.services !== undefined && (!Array.isArray(p.services) || p.services.length > 0)) || !Array.isArray(p.capabilities) || p.capabilities.length || !Array.isArray(p.permissions) || !p.contributions || typeof p.contributions !== 'object') throw new Error('Unsupported plugin contract');
      const c = p.coreCompatibility;
      if (!c || !semver.test(c.minVersion) || !semver.test(c.maxExclusive) || c.pluginApiVersion !== expected.pluginApiVersion || compare(expected.version, c.minVersion) < 0 || compare(expected.version, c.maxExclusive) >= 0) throw new Error(`Incompatible plugin: ${p.id}`);
      for (const dep of p.dependencies) if (!this.definitions.has(dep)) throw new Error(`Missing plugin dependency: ${dep}`);
      const base = join(root, 'plugins', p.id);
      const actual: Record<string, string> = {};
      const walk = (path: string) => {
        const stat = lstatSync(path);
        if (stat.isSymbolicLink()) throw new Error('Plugin symlink forbidden');
        if (stat.isDirectory()) for (const name of readdirSync(path).sort()) walk(join(path, name));
        else if (stat.isFile()) actual[path.slice(root.length + 1).split(sep).join('/')] = createHash('sha256').update(readFileSync(path)).digest('hex');
        else throw new Error('Invalid plugin file');
      };
      walk(base);
      const declared = p.files;
      if (!declared || !Object.keys(actual).length || JSON.stringify(Object.entries(actual).sort()) !== JSON.stringify(Object.entries(declared).sort())) throw new Error(`Plugin files changed: ${p.id}`);
      this.definitions.set(p.id, p);
    }
  }
  list(): readonly Entry[] { return [...this.definitions.values()]; }
  /** Service inventory describes the loaded metadata. Runtime actions and services remain unavailable. */
  catalog() {
    return this.list().map(p => ({
      id: p.id, name: p.name ?? p.id, parentPlugin: p.parentPlugin ?? null, version: p.version,
      kind: 'metadata', dependencies: p.dependencies, capabilities: p.capabilities, actions: p.actions,
      enabled: true, configuredEnabled: true, status: 'active',
    }));
  }
}
