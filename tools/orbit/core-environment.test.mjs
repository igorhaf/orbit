import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { loadWorkspaceConfig } from './workspace-config.mjs';
import { buildCoreValidationPlan } from './core-environment.mjs';

const root = resolve(import.meta.dirname, '../..');
const config = loadWorkspaceConfig(root);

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
  assert.deepEqual(plan.targets.map(target => target.runtime), config.validationEnvironments.find(e => e.id === 'core').targets);
  assert.ok(plan.stages[1].coreOnlyTestCount > 0);
  assert.deepEqual(plan.stages[1].commands.map(command => command.id), ['core-host-registry-contract', 'core-only-tests', ...plan.targets.flatMap(({runtime}) => [runtime + '-api-lint', runtime + '-api-build'])]);
  assert.ok(plan.stages[1].commands[1].args.every(argument => !argument.includes('/plugins/')));
});
