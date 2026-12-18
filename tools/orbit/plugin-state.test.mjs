import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizePluginOverrides, summarizeLivePluginCatalog, comparePluginConfiguration } from './plugin-state.mjs';

test('persisted plugin overrides identify orphaned IDs without calling them active plugins', () => {
  const result = summarizePluginOverrides('rumo', ['cards', 'vault'],
    [{ plugin_id: 'vault', enabled: false }, { plugin_id: 'collections', enabled: false }],
    [{ plugin_id: 'cards', installed: true }], '2026-12-18T00:00:00Z');
  assert.equal(result.authority, 'database-overrides-only');
  assert.equal(result.runtime, 'rumo');
  assert.deepEqual(result.unknownSettings, ['collections']);
  assert.deepEqual(result.unknownInstallations, []);
  assert.deepEqual(result.settings, [{ id: 'collections', value: false }, { id: 'vault', value: false }]);
  assert.ok(result.limitations.includes('effective-plugin-registry-not-inspected'));
});

test('comparison separates visible mismatches from source-known hidden and orphaned overrides', () => {
  const result = comparePluginConfiguration({ status: 'available', settings: [
    { id: 'cards', value: true }, { id: 'vault', value: false }, { id: 'collections', value: false },
  ] }, { status: 'available', plugins: [{ id: 'cards', configuredEnabled: false }] },
  [{ id: 'cards' }, { id: 'vault' }]);
  assert.deepEqual(result.differingOverrideIds, ['cards']);
  assert.deepEqual(result.sourceKnownNotVisibleIds, ['vault']);
  assert.deepEqual(result.absentFromSourceAndVisibleIds, ['collections']);
  assert.equal(result.observedOverrideCount, 1);
  assert.equal(result.matchingOverrideCount, 0);
});

test('live catalog keeps only registry state and reports a source version mismatch', () => {
  const result = summarizeLivePluginCatalog('dev', [{ id: 'cards', version: '1.0.0' }], { runtime: {id:'dev',core:{version:'1.0.1',pluginApiVersion:1}}, plugins: [
    { id: 'cards', version: '1.1.0', status: 'active', enabled: true, configuredEnabled: true,
      dependencies:['ai'], capabilities:[{id:'cards.read'}], configuration: [{ name: 'PRIVATE_VALUE', value: 'test-only' }], actions: [{ inputSchema: { password: 'test-only' } }] },
    { id: 'local', version: '1.0.0', status: 'disabled', enabled: false, configuredEnabled: false },
  ] }, '2026-12-18T00:00:00Z');
  assert.equal(result.authority, 'authenticated-api-catalog');
  assert.deepEqual(result.identity,{status:'verified',id:'dev',coreVersion:'1.0.1',pluginApiVersion:1});
  assert.deepEqual(result.plugins[0].dependencies,['ai']);
  assert.deepEqual(result.plugins[0].capabilities,['cards.read']);
  assert.throws(()=>summarizeLivePluginCatalog('dev',[],{runtime:{id:'prod'},plugins:[]},'now'),/invalid-runtime-identity/);
  assert.equal(result.visiblePluginCount, 2);
  assert.equal(result.activePluginCount, 1);
  assert.deepEqual(result.notInStaticCatalogIds, ['local']);
  assert.deepEqual(result.versionDifferences, [{ id: 'cards', sourceVersion: '1.0.0', liveVersion: '1.1.0' }]);
  assert.equal(JSON.stringify(result).includes('PRIVATE_VALUE'), false);
  assert.equal(JSON.stringify(result).includes('test-only'), false);
  assert.throws(() => summarizeLivePluginCatalog('dev', [], { plugins: [
    { id: 'cards', version: '1.0.0', status: 'active', enabled: true, configuredEnabled: true },
    { id: 'cards', version: '1.0.0', status: 'active', enabled: true, configuredEnabled: true },
  ] }, '2026-12-18T00:00:00Z'), /invalid-plugin-catalog/);
});
