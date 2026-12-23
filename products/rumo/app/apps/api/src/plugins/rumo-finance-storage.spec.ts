import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { Db } from '../db';
import { FinanceUseCases } from '../application/rumo-finance';
import { FinanceRepository, financeRuntime } from '../infrastructure/rumo-finance';
import { matchedTransfers, PROVIDER } from '../domain/rumo-finance';

test('indexed transfers preserve pair matching across items, dates, signs and repeated amounts', () => {
  let seed = 1984;
  const next = (n: number) => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  const tx = Array.from({ length: 600 }, (_, i) => ({
    id: String(i),
    itemId: String(next(4)),
    accountId: String(next(4)),
    currency: next(2) ? 'BRL' : 'USD',
    amountMinor: String(next(11) - 5),
    description: next(4) ? 'example' : 'Pix',
    date: new Date(1760000000000 + next(30) * 43200000).toISOString(),
  }));
  const expected = new Set<string>();
  for (const a of tx)
    for (const b of tx)
      if (
        a.accountId !== b.accountId &&
        a.itemId === b.itemId &&
        a.currency === b.currency &&
        BigInt(a.amountMinor) === -BigInt(b.amountMinor) &&
        Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= 86400000 &&
        /\bpix\b/i.test(a.description + ' ' + b.description)
      )
        expected.add(a.itemId + ':' + a.id);
  assert.ok(expected.size > 0 && expected.size < tx.length);
  assert.deepEqual(matchedTransfers(tx), expected);
});

const directory = process.env.ORBIT_REGRESSION_DATA_DIRECTORY;
test(
  'isolated PostgreSQL verifies financial data ownership, revisions, sync lease and assistant context',
  { skip: !directory || !process.env.DATABASE_URL },
  async () => {
    const schema = 'finance_' + randomUUID().replaceAll('-', '');
    const admin = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = new Db();
    const prior = process.env.ORBIT_DATA_ENCRYPTION_KEY;
    let created = false;
    try {
      assert.equal((await admin.query("SELECT current_setting('data_directory') dir")).rows[0].dir, directory);
      await admin.query('CREATE SCHEMA ' + schema);
      created = true;
      await db.pool.end();
      db.pool = new Pool({ connectionString: process.env.DATABASE_URL, options: '-c search_path=' + schema, max: 4 });
      process.env.ORBIT_DATA_ENCRYPTION_KEY = randomUUID();
      await db.query('CREATE TABLE users(id uuid PRIMARY KEY)');
      for (const file of ['262_prompt_assistant_sessions', '263_rumo_nutrition', '264_rumo_finance_pluggy'])
        await db.query(await readFile(join(__dirname, '../../sql/migrations/' + file + '.sql'), 'utf8'));
      const owner = randomUUID(),
        other = randomUUID(),
        item = randomUUID();
      await db.query('INSERT INTO users VALUES ($1),($2)', [owner, other]);
      const access = { isProfileSimulation: () => false, require: async () => {}, audit: async () => {} };
      const invalid = (message: string): never => {
        throw Error(message);
      };
      const store = new FinanceRepository(db, invalid);
      let amount = 1;
      class QueueFixture extends FinanceUseCases {
        drain() {
          return this.processWebhookQueue();
        }
      }
      const service = new QueueFixture(store, access, () => true, {
        ...financeRuntime,
        env: {},
        invalid,
        errorCode: (e) => {
          throw e;
        },
        providerError: (_, code) => Error(code),
        provider: () => ({
          testCredentials: async () => ({ authenticated: true, expiresAt: '', production: false }),
          getItem: async () => ({ id: item, status: 'UPDATED' }),
          getAccounts: async () => [{ id: 'bank', currencyCode: 'BRL', balance: 10 }],
          getBills: async () => [],
          getInvestments: async () => [],
          getTransactions: async () => [
            { id: 'tx1', type: 'DEBIT', amount: -amount, date: '2026-01-01', description: 'Test' },
          ],
        }),
      });
      const clientId = randomUUID(),
        webhookSigningSecret = randomUUID();
      await service.saveSettings(owner, {
        clientId,
        webhookSigningSecret,
        webhookEnabled: true,
        clientSecret: randomUUID(),
        itemIds: [item],
        enabled: true,
      });
      const { id: categoryId } = await service.addCategory(owner, { name: 'Café' });
      assert.equal((await service.addCategory(owner, { name: 'Cafe' })).id, categoryId);
      const entry = {
        kind: 'expense',
        categoryId,
        description: 'Test',
        amountMinor: '150',
        currency: 'BRL',
        date: '2026-01-02',
      };
      await assert.rejects(service.addLedgerEntry(other, entry), /Categoria/);
      await service.addLedgerEntry(owner, entry);
      const dash = await service.dashboard(owner);
      assert.equal(dash.categories[0].name, 'Café');
      assert.equal(dash.transactions[0].amountMinor, '-150');
      assert.equal((await service.dashboard(other)).transactions.length, 0);
      for (let i = 0; i < 2; i++) assert.equal((await service.sync(owner)).results[0].status, 'updated');
      assert.equal((await db.one('SELECT count(*)::int n FROM rumo_finance_source_versions'))?.n, 2);
      const tx = (await service.dashboard(owner)).transactions.find((t) => t.source === 'pluggy')!;
      const foreign = await service.addCategory(other, { name: 'Other' });
      await assert.rejects(service.classify(owner, tx.id, { categoryId: foreign.id }), /Categoria/);
      await assert.rejects(
        service.classify(owner, tx.id, { categoryId, split: [{ categoryId: foreign.id, amountMinor: '100' }] }),
        /Categoria/,
      );
      await service.classify(owner, tx.id, { categoryId });
      amount = 2;
      await service.sync(owner);
      await assert.rejects(service.classify(owner, tx.id, { categoryId }), /encontrada/);
      const ctx = await service.queryContext(owner, 'gasto');
      assert.equal(ctx.monthlyByCurrency?.BRL.expenseMinor, '350');
      assert.equal((await service.queryContext(other, 'gasto')).available, false);
      const key = 'renda.base';
      await service.saveKnowledge(owner, { key, value: 'one', validUntil: '2099-01-01' });
      assert.equal((await service.queryContext(owner, 'renda')).knowledge?.[0].value, 'one');
      await service.saveKnowledge(owner, { key, value: 'two' });
      assert.equal((await service.queryContext(owner, 'renda')).knowledge?.[0].value, 'two');
      const event = { eventId: randomUUID(), event: 'item/updated', itemId: item, clientId };
      const rawBody = Buffer.from(JSON.stringify(event));
      const seconds = String(Math.floor(Date.now() / 1000));
      const sig =
        't=' +
        seconds +
        ',v1=' +
        createHmac('sha256', webhookSigningSecret)
          .update(seconds + '.')
          .update(rawBody)
          .digest('hex');
      await assert.rejects(service.receiveWebhook({ rawBody }, event, '', ''), /autenticada/);
      assert.equal((await service.receiveWebhook({ rawBody }, event, sig, ''))?.accepted, true);
      assert.equal((await service.receiveWebhook({ rawBody }, event, sig, ''))?.deduplicated, true);
      await service.drain();
      assert.equal((await service.listEvents(owner))[0].state, 'processed');
      assert.equal((await service.listEvents(other)).length, 0);
      const first = randomUUID(),
        second = randomUUID();
      const [connection] = await store.claimSync(owner, PROVIDER, item, first);
      assert.equal((await store.claimSync(owner, PROVIDER, item, second)).length, 0);
      await db.query("UPDATE rumo_finance_connections SET sync_lease_until=now()-interval '1 minute' WHERE id=$1", [
        connection.id,
      ]);
      await store.claimSync(owner, PROVIDER, item, second);
      assert.equal((await store.finishSync(connection.id, owner, 'error', first)).length, 0);
      assert.equal((await store.failSync(owner, item, 'error', 'FAIL', first)).length, 0);
      assert.equal(
        (
          await store.addVersion(
            randomUUID(),
            owner,
            connection.id,
            item,
            'account',
            'other',
            null,
            null,
            null,
            null,
            1,
            'a'.repeat(64),
            'test',
            false,
            first,
          )
        ).length,
        0,
      );
      assert.equal((await store.finishSync(connection.id, owner, 'updated', second)).length, 1);
      await service.deletePersonalData(owner, { confirmation: 'APAGAR_DADOS_FINANCEIROS' });
      assert.equal((await service.dashboard(owner)).categories.length, 0);
      assert.equal((await service.dashboard(other)).categories.length, 1);
    } finally {
      if (prior === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
      else process.env.ORBIT_DATA_ENCRYPTION_KEY = prior;
      await db.pool.end();
      try {
        if (created) await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    }
  },
);
