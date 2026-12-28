import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { coreBoundaryErrors } from './core-boundary.mjs';
import { inspectShared, packageSnapshot } from './shared.mjs';
import { loadNativeDevConfig } from './workspace-config.mjs';

const root = resolve(import.meta.dirname, '../..');

test('native DEV hosts receive the declared sources without projection drift', () => {
  const config = loadNativeDevConfig(root);
  assert.deepEqual(coreBoundaryErrors(root, config), []);
  const result = inspectShared({ root, config });
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(result.projections.map(p => p.path), []);
  assert.deepEqual(result.locks.map(l => l.path), []);
  for (const id of ['dev', 'prod']) {
    assert.ok(result.projectionStates.some(p => p.runtime === id && p.package === '@orbit/native-source'));
  }
});

test('a native package must never default to every product', () => {
  for (const runtimes of [undefined, [], ['dev', 'third-party']]) {
    assert.throws(() => packageSnapshot(root, {id: '@orbit/native-source', files: [{runtimes}]}), /explicit/);
  }
});

test('a type dependency on an extracted module blocks Core even when renamed in the host', () => {
  const config = loadNativeDevConfig(root);
  const core = config.sharedPackages.find(p => p.id === '@orbit/core-source');
  const native = config.sharedPackages.find(p => p.id === '@orbit/native-source');
  core.files = core.files.filter(f => f.source === 'src/execution/types.ts');
  assert.equal(core.files.length, 1);
  native.files = [{source: 'src/renamed.ts', target: 'apps/api/src/execution/context-manifest.ts'}];
  assert.ok(coreBoundaryErrors(root, config).some(message => message.includes('./context-manifest')));
  native.files = [{source: 'src/execution/context-manifest.ts', target: 'apps/api/src/renamed.ts'}];
  assert.ok(coreBoundaryErrors(root, config).some(message => message.includes('./context-manifest')));
});
