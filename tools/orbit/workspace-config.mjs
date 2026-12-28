import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Shared physical product discovery for the CLI and read-only host monitoring.
export function loadWorkspaceConfig(root) {
  const config = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));
  if (config.schemaVersion !== 1 || !Array.isArray(config.runtimes) || !Array.isArray(config.sharedPackages)) throw new Error('Unsupported orbit.workspace.json.');
  // The supervisor carries the next Core manifest while the stable Git
  // checkout can still be at its previously published revision.
  const core = config.sharedPackages.find(pkg => pkg.id === '@orbit/core-source');
  if (core?.path === 'products/core' && core.previousRelease) {
    const path = resolve(root, core.path, 'package.json');
    if (existsSync(path) && !lstatSync(path).isSymbolicLink()) {
      const bytes = readFileSync(path);
      if (createHash('sha256').update(bytes).digest('hex') === core.previousRelease.manifestSha256) {
        const installed = JSON.parse(bytes);
        if (installed.name !== core.id || installed.version !== core.previousRelease.version) throw Error('Invalid stable Core manifest.');
        core.version = installed.version;
        core.files = installed.orbit.files;
        // This pinned Core already owns the targets split out in DEV.
        const installedTargets = new Set(core.files.map(file => file.target));
        config.sharedPackages = config.sharedPackages.filter(pkg =>
          pkg.id !== '@orbit/native-source' || !pkg.files.some(file => installedTargets.has(file.target)));
      }
    }
  }
  const products = resolve(root, config.productsDirectory || 'products');
  if (existsSync(products) && !lstatSync(products).isSymbolicLink()) for (const entry of readdirSync(products, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    const path = resolve(products, entry.name, 'product.profile.json');
    if (!existsSync(path) || lstatSync(path).isSymbolicLink()) continue;
    const profile = JSON.parse(readFileSync(path, 'utf8'));
    const expectedApp = `${config.productsDirectory || 'products'}/${entry.name}/app`;
    const declared = config.runtimes.find(runtime => runtime.id === profile.id);
    if (profile.id !== entry.name || profile.app !== expectedApp || declared && declared.app !== profile.app) throw new Error(`Invalid or duplicate generated product profile: ${entry.name}`);
    if (!declared) config.runtimes.push({ id: profile.id, app: profile.app, webPort: profile.ports.web, apiPort: profile.ports.api });
  }
  return config;
}

// DEV verification uses the candidate manifests and never consults the stable
// Core fallback. Logical runtime ids do not denote deployment stages.
export function loadNativeDevConfig(root) {
  const config = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));
  const hosts = { dev: 'forge', prod: 'workspace' };
  for (const [id, name] of Object.entries(hosts)) {
    const runtime = config.runtimes.find(r => r.id === id);
    if (runtime?.app !== 'products/' + name) throw new Error('Unexpected native runtime layout: ' + id);
    runtime.app = 'products/dev/' + name;
  }
  for (const [id, path] of [['@orbit/core-source', 'core'], ['@orbit/native-source', 'forge/packages/orbit-native']]) {
    const pkg = config.sharedPackages.find(p => p.id === id);
    if (pkg?.path !== 'products/' + path) throw new Error('Unexpected native package layout: ' + id);
    pkg.path = 'products/dev/' + path;
  }
  return config;
}
