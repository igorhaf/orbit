import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { compareInputs, compareRegistry, inventory, scanRuntime } from './reverse-inventory.mjs';

const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

test('input delta reuses, updates, adds and removes only changed keys', () => {
  assert.deepEqual(compareInputs({ a:'1', b:'2', d:'4' }, { a:'1', b:'old', c:'3' }),
    { a:'reused', b:'changed', d:'added', c:'removed' });
});

test('PSR cache requires matching runtime key and verified content digest', () => {
  const known = { modules:[{ id:'labels' }] };
  const previous = { inputs:{ 'apps/a/contracts':sha(known) }, runtimes:[{ id:'a', cacheKey:'same', known }] };
  let scans = 0;
  const reused = scanRuntime({}, { id:'a', app:'apps/a' }, 'same', previous, () => { scans++; return {}; });
  const changed = scanRuntime({}, { id:'a', app:'apps/a' }, 'changed', previous, () => { scans++; return known; });
  assert.equal(reused.hit, true);
  assert.deepEqual(reused.known, known);
  assert.equal(changed.hit, false);
  assert.equal(scans, 1);
});

test('registry divergences are reported without mutation', () => {
  const result = compareRegistry([{ id:'dev', app:'forge/app', webPort:1, apiPort:2 }], [
    { id:'dev', path:'forge/app', webPort:1, apiPort:3 },
    { id:'orphan-fixture', path:'products/missing/app' },
  ]);
  assert.deepEqual(result.orphans, ['orphan-fixture']);
  assert.deepEqual(result.changes.map(row=>row.reason), ['port-divergence','registry-without-runtime']);
  assert.ok(result.changes.every(row=>row.action==='report-only'));
});

test('N03 fixture produces a non-destructive dry-run and leaves registry bytes intact', () => {
  const path = 'workspace/app/apps/api/config/environment-catalog.json';
  const before = createHash('sha256').update(readFileSync(path)).digest('hex');
  const result = inventory({ fixture:true });
  const after = createHash('sha256').update(readFileSync(path)).digest('hex');
  assert.equal(after, before);
  assert.equal(result.plan.mode, 'dry-run');
  assert.deepEqual(result.plan.orphans, ['orphan-fixture']);
  assert.deepEqual(result.plan.applied, []);
  assert.equal(result.plan.destructiveActions, 0);
  assert.equal(result.plan.preserveHistory, true);
  assert.ok(result.plan.changes.some(row=>row.reason==='port-divergence'));
  assert.ok(result.plan.changes.some(row=>row.reason==='artifact-without-owner' && row.action==='quarantine-proposal-only'));
});
