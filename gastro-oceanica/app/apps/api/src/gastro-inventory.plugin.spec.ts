import assert from 'node:assert/strict';
import test from 'node:test';
import { PluginRegistry } from './execution/registries';
import { GastroInventoryService, gastroInventoryPlugin, inventoryMinimum } from './gastro-inventory.plugin';
import { profileSimulationPluginExamples } from './access/profile-simulation-plugins';

function registry() {
  const plugins = new PluginRegistry();
  plugins.register({ id: 'versioned-records', name: 'Registros versionados', version: '1.0.0' });
  plugins.register({ id: 'workspaces', name: 'Workspaces', version: '1.0.0' });
  plugins.register({ id: 'gastro-clinic', name: 'Gestão clínica', version: '1.0.0', dependencies: ['versioned-records', 'workspaces'] });
  plugins.register(gastroInventoryPlugin);
  return plugins;
}

test('Gastro inventory checks the product toggle and delegates read/write permission to the exact workspace scope', async () => {
  const space = '00000000-0000-4000-8000-000000000001';
  const calls: unknown[][] = [];
  const db = { one: async () => ({ id: space }), query: async () => [] };
  const access = { require: async (...args: unknown[]) => { calls.push(args); }, audit: async () => undefined };
  const plugins = registry();
  const service = new GastroInventoryService(db as never, access as never, plugins);
  await service.products(space, 'actor');
  await service.createProduct(space, 'actor', { name: 'Material', unit: 'unidade' });
  assert.deepEqual(calls, [
    ['actor', 'plugin.gastro-inventory.read', 'workspace', space],
    ['actor', 'plugin.gastro-inventory.write', 'workspace', space],
  ]);
  plugins.setEnabled('gastro-inventory', false);
  await assert.rejects(() => service.products(space, 'actor'), /desativado/i);
});

test('Gastro inventory minimum is an optional nonnegative integer and low-stock filtering uses the threshold', async () => {
  assert.equal(inventoryMinimum(undefined), 0);
  assert.equal(inventoryMinimum('12'), 12);
  assert.equal(inventoryMinimum('', 7), 7);
  for (const value of [-1, 1.5, '1.5', 'invalid', 2147483648]) assert.throws(() => inventoryMinimum(value), /Estoque mínimo inválido/);

  const statements: Array<{ sql: string; values: unknown[] }> = [];
  const space = '00000000-0000-4000-8000-000000000001';
  const db = {
    one: async () => ({ id: space }),
    query: async (sql: string, values: unknown[]) => { statements.push({ sql, values }); return []; },
  };
  const service = new GastroInventoryService(db as never, { require: async () => undefined } as never, registry());
  await service.products(space, 'actor', 'low', 'all', 'agulha');
  assert.match(statements[0].sql, /p\.minimum>0 AND p\.current_balance<=p\.minimum/);
  assert.match(statements[0].sql, /position\(lower\(\$4\) in lower\(p\.name\)\)/);
  assert.match(statements[0].sql, /position\(lower\(\$4\) in lower\(COALESCE\(p\.code,''\)\)\)/);
  assert.deepEqual(statements[0].values, [space, 'low', 'all', 'agulha']);
  assert.equal(gastroInventoryPlugin.version, '1.3.0');
});

test('Gastro inventory contributes only synthetic ROOT examples to profiles with inventory read access', () => {
  const examples = profileSimulationPluginExamples([gastroInventoryPlugin], {
    roleId: 'inventory-reader', roleName: 'Leitura de estoque', permissions: ['plugin.gastro-inventory.read'],
  });
  assert.deepEqual(examples.map(({ id, type, is_demo }) => ({ id, type, is_demo })), [
    { id: 'gastro-inventory:stock-overview', type: 'inventory_overview', is_demo: true },
    { id: 'gastro-inventory:lot-review', type: 'inventory_lot', is_demo: true },
  ]);
  assert.deepEqual(profileSimulationPluginExamples([gastroInventoryPlugin], {
    roleId: 'unrelated', roleName: 'Outro perfil', permissions: ['plugin.gastro-clinic.read'],
  }), []);
});
