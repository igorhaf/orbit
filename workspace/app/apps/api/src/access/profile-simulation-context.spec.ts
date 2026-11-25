import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orbitProductName } from '../orbit-architecture';
import { simulatedDemoContext } from './profile-simulation-context';

test('runtime profile fixture follows Core permission filtering', () => {
  const role = { id: 'observer', name: 'Observador', permissions: ['access.audit.read'] };
  const context = simulatedDemoContext(role, role.permissions);
  assert.equal(context.product, orbitProductName);
  assert.deepEqual(context.records, []);
  assert.equal(context.flows.find(flow => flow.id === 'access.audit.read')?.available, true);
});
