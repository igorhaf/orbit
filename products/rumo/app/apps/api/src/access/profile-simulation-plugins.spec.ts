import test from 'node:test';
import assert from 'node:assert/strict';
import { profileSimulationPluginExamples, withProfileSimulationPluginExamples } from './profile-simulation-plugins';

test('collects only bounded, marked domain examples without persisting or authorizing them', () => {
  const examples = profileSimulationPluginExamples([{
    id: 'clinic-demo', name: 'Clinic demo', version: '1.0.0',
    contributions: { profileSimulationExamples: context => [
      { id: context.roleId, title: 'Agendamento ilustrativo', type: 'appointment', state: 'scheduled', description: 'Dados sintéticos.', is_demo: true },
      { id: 'unsafe', title: 'Invalido', type: 'sample', state: 'sample', description: 'Must not pass', is_demo: false as true },
    ] },
  }], { roleId: 'student', roleName: 'Estudante', permissions: ['boards.read'] });
  assert.deepEqual(examples, [{
    id: 'clinic-demo:student', title: 'Agendamento ilustrativo', type: 'appointment',
    state: 'scheduled', description: 'Dados sintéticos.', is_demo: true,
  }]);
});

test('skips a failed plugin and caps example count and field lengths', () => {
  const examples = profileSimulationPluginExamples([
    { id: 'broken', name: 'Broken', version: '1.0.0', contributions: { profileSimulationExamples: () => { throw new Error('ignored'); } } },
    { id: 'many', name: 'Many', version: '1.0.0', contributions: { profileSimulationExamples: () => Array.from({length: 30}, (_, i) => ({ id: String(i), title: 'T'.repeat(200), type: 'task', state: 'open', description: 'D'.repeat(600), is_demo: true as const })) } },
  ], { roleId: 'root-view', roleName: 'Root view', permissions: [] });
  assert.equal(examples.length, 12);
  assert.equal(examples[0].title.length, 160);
  assert.equal(examples[0].description.length, 500);
  assert.ok(examples.every(example => example.id.startsWith('many:') && example.is_demo));
});

test('deduplicates plugin example IDs and IDs already present in the base context', () => {
  const plugin = {
    id: 'clinic-demo', name: 'Clinic demo', version: '1.0.0',
    contributions: { profileSimulationExamples: () => [
      { id: 'same', title: 'Primeiro', type: 'task', state: 'open', description: 'Sintético.', is_demo: true as const },
      { id: 'same', title: 'Duplicado', type: 'task', state: 'open', description: 'Sintético.', is_demo: true as const },
      { id: 'fresh', title: 'Novo', type: 'task', state: 'open', description: 'Sintético.', is_demo: true as const },
    ] },
  };
  const context = { roleId: 'reviewer', roleName: 'Revisora', permissions: ['boards.read'] };
  assert.deepEqual(profileSimulationPluginExamples([plugin], context).map(example => example.id), [
    'clinic-demo:same', 'clinic-demo:fresh',
  ]);
  const result = withProfileSimulationPluginExamples({ records: [{ id: 'clinic-demo:same' }] }, [plugin], context);
  assert.deepEqual(result.records.map(record => record.id), ['clinic-demo:same', 'clinic-demo:fresh']);
});

test('includes examples only from plugins enabled by the current registry snapshot', () => {
  const plugins = ['enabled-domain', 'disabled-domain'].map(id => ({
    id, name: id, version: '1.0.0',
    contributions: { profileSimulationExamples: () => [{
      id: 'sample', title: id, type: 'sample', state: 'available', description: 'Fictício.', is_demo: true as const,
    }] },
  }));
  const enabled = new Set(['enabled-domain']);
  const context = { roleId: 'reader', roleName: 'Leitor', permissions: ['sample.read'] };
  assert.deepEqual(profileSimulationPluginExamples(plugins, context, id => enabled.has(id)).map(item => item.id), [
    'enabled-domain:sample',
  ]);
  enabled.clear();
  assert.deepEqual(profileSimulationPluginExamples(plugins, context, id => enabled.has(id)), []);
});
