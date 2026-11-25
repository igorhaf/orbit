import test from 'node:test';
import assert from 'node:assert/strict';
import { simulatedDemoContext } from './profile-simulation-context';

test('Rumo ROOT simulation uses fictitious board and card examples for the simulated role', () => {
  const profile = { id: 'project-member', name: 'Membro de projetos', permissions: ['boards.read'] };
  const context = simulatedDemoContext(profile, ['boards.read']);

  assert.equal(context.mode, 'read_only_demo');
  assert.equal(context.product, 'Rumo');
  assert.match(context.workspace.name, /Espaço de projetos/);
  assert.deepEqual(context.records.map(({ type, state }) => [type, state]), [
    ['board', 'active'], ['card', 'in_progress'], ['card', 'done'],
  ]);
  assert.ok(context.records.every(record => record.is_demo));
  assert.equal(context.flows.find(flow => flow.id === 'boards.read')?.available, true);
  assert.equal(context.flows.find(flow => flow.id === 'boards.write')?.available, false);
});

test('Rumo ROOT simulation hides domain examples when the effective role cannot read boards', () => {
  const context = simulatedDemoContext(
    { id: 'observer', name: 'Observador', permissions: ['access.audit.read'] },
    ['access.audit.read'],
  );

  assert.deepEqual(context.records, []);
  assert.equal(context.flows.find(flow => flow.id === 'boards.read')?.available, false);
  assert.equal(context.flows.find(flow => flow.id === 'access.audit.read')?.available, true);
});
