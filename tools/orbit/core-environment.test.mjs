import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { buildCoreValidationPlan } from './core-environment.mjs';

const root = resolve(import.meta.dirname, '../..');
const config = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));

test('Core validation is a two-stage lane and is not registered as a product runtime', () => {
  const plan = buildCoreValidationPlan(root, config);
  assert.equal(plan.id, 'core');
  assert.equal(plan.ok, true);
  assert.equal(plan.verificationStatus, 'planned');
  assert.equal(plan.scaffold.status, 'planned');
  assert.match(plan.scaffold.fingerprint, /^[a-f0-9]{64}$/);
  assert.deepEqual(plan.stages.map(stage => stage.id), ['forge-plugin-reconciliation', 'latest-core-compatibility']);
  assert.equal(config.runtimes.some(runtime => runtime.id === 'core'), false);
  assert.ok(plan.stages[0].commands.some(command=>command.id==='forge-architecture-cycles'&&command.args.includes('--verify-boundaries')));
  assert.ok(plan.forge.registeredPlugins > 0);
  assert.deepEqual(plan.targets.map(target => target.runtime), ['gastro-oceanica']);
  assert.ok(plan.stages[1].coreOnlyTestCount > 0);
  assert.deepEqual(plan.stages[1].commands.map(command => command.id), ['core-host-registry-contract', 'core-only-tests', 'gastro-oceanica-api-lint', 'gastro-oceanica-api-build']);
  assert.ok(plan.stages[1].commands[1].args.every(argument => !argument.includes('/plugins/')));
});
