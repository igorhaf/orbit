import {readFileSync} from 'node:fs';
import {relative} from 'node:path';

// Both the catalog and the inventory must observe the same declarative inputs.
export const productContractFile = path => /\/product-contracts\/[^/]+-domain-contracts\.json$/.test(path);
const identifier = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);

function validManifest(contract, host) {
  return contract?.schemaVersion === 1 && identifier(contract.id) && identifier(contract.sourceRuntime)
    && !['dev','prod'].includes(contract.sourceRuntime)
    && (host === 'dev' || host === contract.sourceRuntime)
    && contract.ownership === 'product' && contract.execution === 'not-installed-in-forge'
    && Array.isArray(contract.plugins) && contract.plugins.length > 0
    && contract.plugins.every(plugin => identifier(plugin?.id) && typeof plugin.version === 'string'
      && typeof plugin.source === 'string' && (plugin.parentPlugin == null || identifier(plugin.parentPlugin))
      && Array.isArray(plugin.dependencies) && plugin.dependencies.every(identifier));
}

// Legacy Forge declarations and product-local records share a static format.
// Never resolve or execute a path supplied by a manifest.
export function readProductContracts(root, host, files, diagnostics) {
  const contracts = [];
  for (const file of files) {
    let contract;
    try { contract = JSON.parse(readFileSync(file, 'utf8')); } catch { /* report the path only */ }
    if (validManifest(contract, host)) contracts.push(contract);
    else diagnostics.push({severity:'error', code:'invalid-external-product-contract', path:relative(root,file)});
  }
  return contracts;
}

// Compare only selected runtimes. Full compatibility also checks the required legacy manifest.
export function checkProductContracts(runtimes, diagnostics) {
  const byId = new Map(runtimes.map(runtime => [runtime.id,runtime]));
  const manifests = new Set(), claims = new Set();
  for (const host of runtimes) for (const contract of host.externalContracts) {
    const owner = byId.get(contract.sourceRuntime);
    const fail = (code, plugin) => diagnostics.push({severity:'error', code, runtime:host.id, contract:contract.id, plugin});
    if (manifests.has(contract.id)) fail('duplicate-product-contract');
    manifests.add(contract.id);
    for (const plugin of contract.plugins) {
      const key = contract.sourceRuntime + '/' + plugin.id;
      if (claims.has(key)) fail('duplicate-product-claim', plugin.id);
      claims.add(key);
      if (byId.get('dev')?.plugins.some(item => item.registered && item.id === plugin.id))
        fail('product-installed-in-forge', plugin.id);
      if (!owner) {
        if (runtimes.length > 1) fail('missing-product-runtime', plugin.id);
        continue;
      }
      const actual = owner.plugins.find(item => item.registered && item.id === plugin.id);
      if (!actual || actual.path !== plugin.source || !actual.path.startsWith(owner.app + '/apps/api/src/')
          || actual.version !== plugin.version || (actual.parentPlugin ?? null) !== (plugin.parentPlugin ?? null)
          || !Array.isArray(actual.dependencies)
          || JSON.stringify([...actual.dependencies].sort()) !== JSON.stringify([...plugin.dependencies].sort()))
        fail('external-product-contract-drift', plugin.id);
    }
  }
}
