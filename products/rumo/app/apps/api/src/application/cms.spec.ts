import assert from 'node:assert/strict';
import test from 'node:test';
import { CmsService } from '../adapters/cms';
import { cmsRules } from '../domain/cms';

test('CMS validates terms and scheduled dates before opening a transaction', async () => {
  const service = new CmsService({} as never);
  await assert.rejects(service.save('actor', { title: 'Teste', termIds: ['invalid'] }), { status: 400 });
  await assert.rejects(service.save('actor', { title: 'Teste', status: 'scheduled', scheduledAt: 'invalid' }), { status: 400 });
});

test('CMS distinguishes omitted classifications from clearing them and checks navigation links', () => {
  const rules = cmsRules(message => { throw new Error(message); });
  assert.equal(rules.entry({ title: 'Página' }).termIds, undefined);
  assert.deepEqual(rules.entry({ title: 'Página', termIds: [] }).termIds, []);
  assert.equal(rules.menuItem({ label: 'Página', url: '/home' }).url, '/home');
  assert.throws(() => rules.menuItem({ label: 'Página', url: '//external.invalid' }));
});

test('CMS assigns a batch of terms in one statement and rolls back a failed association', async () => {
  const calls: string[] = [];
  const client = {
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes('INSERT INTO cms_entry_terms')) throw new Error('term unavailable');
      return { rows: [{ id: 'entry' }] };
    },
    release() { calls.push('released'); },
  };
  const service = new CmsService({ one: async () => ({}), pool: { connect: async () => client } } as never);
  const termIds = ['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'];
  await assert.rejects(service.save('actor', { title: 'Teste', termIds }), /term unavailable/);
  assert.ok(calls.some(sql => sql.includes('unnest($2::uuid[])')));
  assert.deepEqual(calls.slice(-2), ['ROLLBACK', 'released']);
  assert.ok(!calls.includes('COMMIT'));
});
