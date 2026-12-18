import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Shared physical product discovery for the CLI and read-only host monitoring.
export function loadWorkspaceConfig(root) {
  const config = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));
  if (config.schemaVersion !== 1 || !Array.isArray(config.runtimes) || !Array.isArray(config.sharedPackages)) throw new Error('Unsupported orbit.workspace.json.');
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
