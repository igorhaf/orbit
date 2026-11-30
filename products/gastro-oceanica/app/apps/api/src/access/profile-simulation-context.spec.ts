import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gastroClinicPlugin } from '../gastro-clinic.plugin';
import { simulatedDemoContext } from './profile-simulation-context';
import { withProfileSimulationPluginExamples } from './profile-simulation-plugins';

test('Gastro keeps role persona isolated and gates generic tasks by effective board permission', () => {
  const role = { id: 'clinic-reader', name: 'Leitura clínica', permissions: ['plugin.gastro-clinic.read'] };
  const context = simulatedDemoContext(role, role.permissions);

  assert.equal(context.product, 'Gastro Oceânica');
  assert.equal(context.role.id, role.id);
  assert.match(context.persona.email, /@demo\.invalid$/);
  assert.deepEqual(context.records, []);
  assert.equal(context.flows.find(flow => flow.id === 'boards.read')?.available, false);

  const enriched = withProfileSimulationPluginExamples(context, [gastroClinicPlugin], {
    roleId: role.id, roleName: role.name, permissions: role.permissions,
  });
  assert.ok(enriched.records.some(record => record.type === 'patient'));
  assert.ok(enriched.records.every(record => record.is_demo));
});

test('Gastro generic board examples appear only when boards.read is effective', () => {
  const role = { id: 'board-reader', name: 'Leitor de quadros', permissions: ['boards.read'] };
  const context = simulatedDemoContext(role, role.permissions);

  assert.deepEqual(context.records.map(record => record.type), ['task', 'task', 'task']);
  assert.ok(context.records.every(record => record.is_demo));
});
