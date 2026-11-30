import assert from 'node:assert/strict';
import test from 'node:test';
import { PluginRegistry } from './registries';

function registerNavigation(href: string) {
  const registry = new PluginRegistry();
  registry.register({
    id: 'navigation-fixture',
    name: 'Navigation fixture',
    version: '1.0.0',
    contributions: { navigation: [{ id: 'filtered-list', label: 'Filtered list', href }] },
  });
}

test('accepts canonical same-origin links with a query string', () => {
  assert.doesNotThrow(() => registerNavigation('/extensions/gastro-clinic?kind=appointment'));
  assert.doesNotThrow(() => registerNavigation('/calendar?kind=schedule_block&state=active'));
});

test('rejects external, ambiguous, non-canonical and fragment navigation URLs', () => {
  for (const href of [
    'https://example.test/calendar',
    '//example.test/calendar',
    '/\\\\example.test/calendar',
    '/../outside',
    '/calendar#details',
    '/calendar?kind=has space',
  ]) assert.throws(() => registerNavigation(href), /Link de navegação inválido/);
});

test('rejects a dependency cycle without retaining the cyclic plugin', () => {
  const registry = new PluginRegistry();
  registry.register({ id: 'plugin-a', name: 'Plugin A', version: '1.0.0', dependencies: ['plugin-b'] });

  assert.throws(() => registry.register({
    id: 'plugin-b', name: 'Plugin B', version: '1.0.0', dependencies: ['plugin-a'],
  }), /Dependência circular: plugin-b → plugin-a → plugin-b/);
  assert.deepEqual(registry.list().map(plugin => plugin.id), ['plugin-a']);
  assert.equal(registry.isEnabled('plugin-a'), false);
});

test('fails closed when a registered plugin has a missing dependency', () => {
  const registry = new PluginRegistry();
  registry.register({ id: 'plugin-a', name: 'Plugin A', version: '1.0.0', dependencies: ['missing-plugin'] });

  assert.equal(registry.isEnabled('plugin-a'), false);
  assert.throws(() => registry.dependencyChain('plugin-a'), /Dependência não instalada: missing-plugin/);
});
