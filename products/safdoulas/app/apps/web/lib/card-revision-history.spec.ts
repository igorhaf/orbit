import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareCardRevisionSnapshots } from './card-revision-history';

test('card history compares only user-facing versioned fields', () => {
  const changes = compareCardRevisionSnapshots(
    { title: 'Revisar proposta', description: 'Versão nova', due_date: '2026-11-22', ai_project_id: 'private-new' },
    { title: 'Revisar proposta', description: 'Versão antiga', due_date: null, ai_project_id: 'private-old' },
  );
  assert.deepEqual(changes, [
    { key: 'description', label: 'Descrição', before: 'Versão antiga', after: 'Versão nova' },
    { key: 'due_date', label: 'Prazo', before: '(vazio)', after: '2026-11-22' },
  ]);
  assert.deepEqual(compareCardRevisionSnapshots({ title: 'Baseline' }), []);
});
