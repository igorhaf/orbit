import assert from 'node:assert/strict';
import test from 'node:test';
import { PluginRegistry } from '../../execution/registries';
import { collectionsPlugin } from '../collections/collections.plugin';
import { rumoCollectionsPlugin } from './definition';

test('Rumo collections is a versioned Forge catalog source and stays inactive in Forge', () => {
  const registry = new PluginRegistry('dev');
  registry.register(collectionsPlugin);
  registry.register(rumoCollectionsPlugin);
  registry.setEnabled(rumoCollectionsPlugin.id, false);

  const entry = registry.catalog().find(plugin => plugin.id === 'rumo-collections');
  assert.equal(entry?.version, '1.0.0');
  assert.equal(entry?.parentPlugin, 'collections');
  assert.deepEqual(entry?.dependencies, ['collections']);
  assert.equal(entry?.status, 'disabled');
  assert.equal(registry.isEnabled('rumo-collections'), false);
});
