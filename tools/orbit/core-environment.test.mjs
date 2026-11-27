import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { buildCoreValidationPlan } from './core-environment.mjs';

const root = resolve(import.meta.dirname, '../..');
const config = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));
const adopeProfile = JSON.parse(readFileSync(resolve(root, 'products/adope/product.profile.json'), 'utf8'));
const controlProfile = JSON.parse(readFileSync(resolve(root, 'products/control/product.profile.json'), 'utf8'));
config.runtimes.push({ id: adopeProfile.id, app: adopeProfile.app, webPort: adopeProfile.ports.web, apiPort: adopeProfile.ports.api });
config.runtimes.push({ id: controlProfile.id, app: controlProfile.app, webPort: controlProfile.ports.web, apiPort: controlProfile.ports.api });

test('Core validation is a two-stage lane and is not registered as a product runtime', () => {
  const plan = buildCoreValidationPlan(root, config);
  assert.equal(plan.id, 'core');
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.stages.map(stage => stage.id), ['forge-plugin-reconciliation', 'latest-core-compatibility']);
  assert.equal(config.runtimes.some(runtime => runtime.id === 'core'), false);
  assert.ok(plan.forge.registeredPlugins > 0);
  assert.deepEqual(plan.targets.map(target => target.runtime), ['control', 'adope']);
  assert.ok(plan.stages[1].coreOnlyTestCount > 0);
  assert.equal(plan.stages[1].commands[1].id, 'control-api-build');
  assert.ok(plan.stages[1].commands[0].args.every(argument => !argument.includes('/plugins/')));
  assert.equal(JSON.parse(readFileSync(resolve(root, 'products/control/product.profile.json'), 'utf8')).coreValidationEnvironment, 'core');
});
