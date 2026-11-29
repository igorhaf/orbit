import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { deliveryPluginDefinition } from '../../delivery/controller';
import type { DeliveryRunner } from '../../delivery/runner';
import { PluginRegistry } from '../../execution/registries';
import { environmentManagementPlugin } from './environment-management.plugin';

test('environment-management stays available without Delivery and is hidden when uninstalled', () => {
  const registry = new PluginRegistry('dev');
  registry.register(deliveryPluginDefinition({} as DeliveryRunner));
  registry.register(environmentManagementPlugin);

  const id = 'environment-management';
  assert.equal(registry.isEnabled('delivery'), true);
  assert.equal(registry.isInstalled(id), true);
  assert.equal(registry.isEnabled(id), true);
  assert.equal(registry.catalog().find(plugin => plugin.id === id)?.version, '1.0.0');
  assert.deepEqual(registry.dependencyChain(id), [id]);

  registry.setEnabled('delivery', false);

  assert.equal(registry.isEnabled('delivery'), false);
  assert.equal(registry.isEnabled(id), true);
  const capabilities = ['environments.read', 'environments.manage'];
  for (const capability of capabilities) {
    assert.deepEqual(registry.getCapability(id, capability).permissions, [capability]);
  }

  registry.setInstalled(id, false);

  assert.equal(registry.isInstalled(id), false);
  assert.equal(registry.isEnabled(id), false);
  assert.equal(registry.catalog().some(plugin => plugin.id === id), false);
  for (const capability of capabilities) {
    assert.throws(() => registry.getCapability(id, capability), /O plugin environment-management está desativado/);
  }
});
