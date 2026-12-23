import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { PluginRegistry } from './execution/registries';
import { GastroFinanceService, gastroFinancePlugin } from './gastro-finance.plugin';

const bindir = process.env.ORBIT_TEST_PG_BINDIR || '/usr/lib/postgresql/16/bin';
const supported = ['/initdb', '/postgres'].every(file => {
  try { execFileSync('test', ['-x', `${bindir}${file}`]); return true; } catch { return false; }
});

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not allocate an ephemeral PostgreSQL port.');
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return address.port;
}

async function waitForPostgres(pool: Pool, process: ChildProcess, getError: () => string) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (process.exitCode !== null) throw new Error(`Disposable PostgreSQL exited with code ${process.exitCode}: ${getError()}`);
    try { await pool.query('SELECT 1'); return; } catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  throw new Error(`Disposable PostgreSQL did not become ready: ${getError()}`);
}

test('Gastro finance enforces idempotency, serial settlement, transfers, reversals and immutable history in disposable PostgreSQL', { skip: !supported && 'PostgreSQL 16 binaries are unavailable; set ORBIT_TEST_PG_BINDIR to a local PostgreSQL 16 bin directory.' }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'orbit-gastro-finance-'));
  const port = await freePort();
  let server: ChildProcess | undefined;
  let serverError = '';
  let pool: Pool | undefined;
  try {
    const role = process.env.USER || 'orbit_test';
    execFileSync(join(bindir, 'initdb'), ['-D', directory, '--no-locale', '--encoding=UTF8', '--auth=trust', '--no-sync', `--username=${role}`], { stdio: 'ignore' });
    server = spawn(join(bindir, 'postgres'), ['-D', directory, '-h', '127.0.0.1', '-p', String(port), '-F', '-c', 'listen_addresses=127.0.0.1', '-c', `unix_socket_directories=${directory}`], { stdio: ['ignore', 'ignore', 'pipe'] });
    server.stderr?.on('data', chunk => { serverError = (serverError + String(chunk)).slice(-2000); });
    pool = new Pool({ connectionString: `postgresql://${encodeURIComponent(role)}@127.0.0.1:${port}/postgres`, connectionTimeoutMillis: 500 });
    await waitForPostgres(pool, server, () => serverError.trim());
    await pool.query('CREATE TABLE users(id uuid PRIMARY KEY,name text NOT NULL); CREATE TABLE workspaces(id uuid PRIMARY KEY,archived_at timestamptz);');
    await pool.query(await readFile(join(__dirname, '../sql/migrations/301_gastro_finance.sql'), 'utf8'));
    await pool.query(await readFile(join(__dirname, '../sql/migrations/302_gastro_finance_categories.sql'), 'utf8'));
    await pool.query(await readFile(join(__dirname, '../sql/migrations/303_gastro_finance_cost_centers.sql'), 'utf8'));
    await pool.query(await readFile(join(__dirname, '../sql/migrations/304_gastro_finance_payment_methods.sql'), 'utf8'));
    await pool.query(await readFile(join(__dirname, '../sql/migrations/305_gastro_finance_bank_accounts.sql'), 'utf8'));
    await pool.query(await readFile(join(__dirname, '../sql/migrations/306_gastro_finance_account_transfers.sql'), 'utf8'));
    await pool.query(await readFile(join(__dirname, '../sql/migrations/307_gastro_finance_entry_bank_accounts.sql'), 'utf8'));

    const actor = randomUUID(), workspace = randomUUID(), otherWorkspace = randomUUID();
    await pool.query('INSERT INTO users(id,name) VALUES($1,$2)', [actor, 'Conta sintética']);
    await pool.query('INSERT INTO workspaces(id) VALUES($1),($2)', [workspace, otherWorkspace]);
    const plugins = new PluginRegistry();
    plugins.register({ id: 'workspaces', name: 'Workspaces', version: '1.0.0' });
    plugins.register({ id: 'versioned-records', name: 'Registros versionados', version: '1.0.0' });
    plugins.register({ id: 'gastro-clinic', name: 'Gestão clínica', version: '1.0.0', dependencies: ['versioned-records', 'workspaces'] });
    plugins.register(gastroFinancePlugin);
    const permissionCalls: string[] = [], auditCalls: string[] = [];
    const db = { pool, one: async (sql: string, params: unknown[] = []) => (await pool!.query(sql, params)).rows[0] ?? null, query: async (sql: string, params: unknown[] = []) => (await pool!.query(sql, params)).rows };
    const access = { require: async (_user: string, permission: string) => { permissionCalls.push(permission); }, audit: async (_user: string, action: string) => { auditCalls.push(action); } };
    const finance = new GastroFinanceService(db as never, access as never, plugins);

    const operationKey = randomUUID();
    const receivable = await finance.createEntry(workspace, actor, { direction: 'receivable', category: 'service', amount_minor: 10_000, due_on: '2026-12-15', operation_key: operationKey }) as { id: string; balance_minor: string; replayed: boolean };
    assert.equal(receivable.balance_minor, '10000');
    assert.equal(receivable.replayed, false);
    assert.equal((await finance.createEntry(workspace, actor, { direction: 'receivable', category: 'service', amount_minor: 10_000, due_on: '2026-12-15', operation_key: operationKey }) as { id: string; replayed: boolean }).id, receivable.id);
    await assert.rejects(() => finance.createEntry(workspace, actor, { direction: 'receivable', category: 'service', amount_minor: 9_000, operation_key: operationKey }), /chave de operação/i);

    const settlementKeyA = randomUUID(), settlementKeyB = randomUUID();
    const settlements = await Promise.allSettled([
      finance.settle(workspace, actor, receivable.id, { amount_minor: 7_000, method: 'pix', operation_key: settlementKeyA }),
      finance.settle(workspace, actor, receivable.id, { amount_minor: 7_000, method: 'pix', operation_key: settlementKeyB }),
    ]);
    assert.equal(settlements.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(settlements.filter(result => result.status === 'rejected').length, 1);
    const firstSettlement = settlements.find(result => result.status === 'fulfilled') as PromiseFulfilledResult<{ movement_id: string; entry: { status: string; balance_minor: string } }>;
    const successfulKey = settlements[0]?.status === 'fulfilled' ? settlementKeyA : settlementKeyB;
    assert.equal(firstSettlement.value.entry.status, 'partial');
    assert.equal(firstSettlement.value.entry.balance_minor, '3000');
    assert.equal((await finance.settle(workspace, actor, receivable.id, { amount_minor: 7_000, method: 'pix', operation_key: successfulKey })).replayed, true);

    const finalSettlement = await finance.settle(workspace, actor, receivable.id, { amount_minor: 3_000, method: 'cash', operation_key: randomUUID() });
    assert.equal(finalSettlement.entry.status, 'settled');
    assert.equal(finalSettlement.entry.balance_minor, '0');
    const reversalKey = randomUUID();
    assert.equal((await finance.reverse(workspace, actor, firstSettlement.value.movement_id, { reason: 'entered_in_error', operation_key: reversalKey })).replayed, false);
    assert.equal((await finance.reverse(workspace, actor, firstSettlement.value.movement_id, { reason: 'entered_in_error', operation_key: reversalKey })).replayed, true);
    const afterReversal = (await finance.entries(workspace, actor, 'all', 'partial'))[0] as { id: string; balance_minor: string; status: string };
    assert.equal(afterReversal.id, receivable.id);
    assert.equal(afterReversal.balance_minor, '7000');
    await assert.rejects(() => finance.reverse(workspace, actor, firstSettlement.value.movement_id, { reason: 'entered_in_error', operation_key: randomUUID() }), /já foi estornada/i);
    await assert.rejects(() => finance.voidEntry(workspace, actor, receivable.id), /histórico financeiro/i);

    const untouched = await finance.createEntry(workspace, actor, { direction: 'payable', category: 'supplies', amount_minor: 4_250, operation_key: randomUUID() }) as { id: string; status: string };
    assert.equal((await finance.voidEntry(workspace, actor, untouched.id)).status, 'void');

    const parent = await finance.createCategory(workspace, actor, { direction: 'payable', name: 'Despesas sintéticas' });
    const child = await finance.createCategory(workspace, actor, { direction: 'payable', name: 'Materiais sintéticos', parent_id: parent.id });
    assert.equal((await finance.categories(otherWorkspace, actor)).length, 0);
    await assert.rejects(() => finance.createCategory(workspace, actor, { direction: 'receivable', name: 'Receita incompatível', parent_id: parent.id }), /mesmo workspace e tipo/i);
    await assert.rejects(() => finance.createCategory(workspace, actor, { direction: 'payable', name: 'materiais SINTÉTICOS' }), /já existe/i);
    await assert.rejects(() => finance.createEntry(otherWorkspace, actor, { direction: 'payable', category_id: child.id, amount_minor: 100, operation_key: randomUUID() }), /não está disponível/i);
    await assert.rejects(() => finance.createEntry(workspace, actor, { direction: 'receivable', category_id: child.id, amount_minor: 100, operation_key: randomUUID() }), /não está disponível/i);
    const edited = await finance.updateCategory(workspace, actor, child.id, { name: 'Material de demonstração' });
    assert.equal(edited.name, 'Material de demonstração');
    const customEntry = await finance.createEntry(workspace, actor, { direction: 'payable', category_id: child.id, amount_minor: 5_200, operation_key: randomUUID() }) as { id: string; category: string };
    assert.equal(customEntry.category, 'Material de demonstração');
    await finance.updateCategory(workspace, actor, child.id, { name: 'Nome atualizado depois' });
    assert.equal((await finance.entries(workspace, actor)).find(entry => entry.id === customEntry.id)?.category, 'Material de demonstração');
    await assert.rejects(() => finance.deleteCategory(workspace, actor, child.id), /lançamentos vinculados/i);
    await assert.rejects(() => finance.deleteCategory(workspace, actor, parent.id), /subcategorias/i);
    const disposable = await finance.createCategory(workspace, actor, { direction: 'receivable', name: 'Categoria para remoção' });
    assert.equal((await finance.deleteCategory(workspace, actor, disposable.id)).deleted, true);
    const center = await finance.createCostCenter(workspace, actor, { name: 'Atendimento sintético' });
    assert.equal((await finance.costCenters(otherWorkspace, actor)).length, 0);
    await assert.rejects(() => finance.createCostCenter(workspace, actor, { name: 'atendimento SINTÉTICO' }), /já existe/i);
    const renamedCenter = await finance.updateCostCenter(workspace, actor, center.id, { name: 'Operação demonstrativa' });
    assert.equal(renamedCenter.name, 'Operação demonstrativa');
    assert.equal((await finance.deleteCostCenter(workspace, actor, center.id)).deleted, true);
    await assert.rejects(() => finance.updateCostCenter(otherWorkspace, actor, center.id, { name: 'Acesso indevido' }), /não encontrado/i);
    const paymentMethod = await finance.createPaymentMethod(workspace, actor, { method_type: 'pix', display_name: 'PIX sintético' });
    assert.equal((await finance.paymentMethods(otherWorkspace, actor)).length, 0);
    await assert.rejects(() => finance.createPaymentMethod(workspace, actor, { method_type: 'pix', display_name: 'pix SINTÉTICO' }), /já existe/i);
    const customSettlementKey = randomUUID();
    const customSettlement = await finance.settle(workspace, actor, receivable.id, { amount_minor: 2_000, payment_method_id: paymentMethod.id, operation_key: customSettlementKey });
    assert.equal(customSettlement.replayed, false);
    assert.equal((await finance.settle(workspace, actor, receivable.id, { amount_minor: 2_000, payment_method_id: paymentMethod.id, operation_key: customSettlementKey })).replayed, true);
    await finance.updatePaymentMethod(workspace, actor, paymentMethod.id, { display_name: 'PIX renomeado' });
    assert.equal((await finance.movements(workspace, actor)).find(row => row.id === customSettlement.movement_id)?.method_label, 'PIX sintético');
    await finance.updatePaymentMethod(workspace, actor, paymentMethod.id, { enabled: false });
    assert.equal((await finance.settle(workspace, actor, receivable.id, { amount_minor: 2_000, payment_method_id: paymentMethod.id, operation_key: customSettlementKey })).replayed, true);
    await assert.rejects(() => finance.settle(workspace, actor, receivable.id, { amount_minor: 100, payment_method_id: paymentMethod.id, operation_key: randomUUID() }), /desativada/i);
    await finance.reverse(workspace, actor, customSettlement.movement_id, { reason: 'entered_in_error', operation_key: randomUUID() });
    const bankAccount = await finance.createBankAccount(workspace, actor, { account_name: 'Conta de demonstração', bank_name: 'Banco do Brasil', opening_balance_minor: 25_000, opening_balance_date: '2026-11-20' });
    const destinationAccount = await finance.createBankAccount(workspace, actor, { account_name: 'Reserva sintética', bank_name: 'Outro Banco', opening_balance_minor: 0 });
    assert.equal((await finance.bankAccounts(otherWorkspace, actor)).length, 0);
    const foreignAccount = await finance.createBankAccount(otherWorkspace, actor, { account_name: 'Conta externa de teste', bank_name: 'Outro Banco', opening_balance_minor: 0 });
    await assert.rejects(() => finance.createBankAccount(workspace, actor, { account_name: 'conta DE DEMONSTRAÇÃO', bank_name: 'Banco do Brasil', opening_balance_minor: 0 }), /já existe/i);
    const updatedAccount = await finance.updateBankAccount(workspace, actor, bankAccount.id, { account_name: 'Caixinha sintética', bank_name: 'Não é Conta Corrente (Ex: Caixinha)', opening_balance_minor: 0, opening_balance_date: null });
    assert.equal(updatedAccount.bank_name, 'Não é Conta Corrente (Ex: Caixinha)');
    assert.equal(updatedAccount.opening_balance_minor, '0');
    const linkedEntryKey = randomUUID();
    const linkedEntry = await finance.createEntry(workspace, actor, { direction: 'payable', category: 'supplies', amount_minor: 7_500, bank_account_id: bankAccount.id, operation_key: linkedEntryKey }) as { id: string; bank_account_id: string; bank_account_label: string };
    assert.equal(linkedEntry.bank_account_id, bankAccount.id);
    assert.equal(linkedEntry.bank_account_label, 'Não é Conta Corrente (Ex: Caixinha) · Caixinha sintética');
    assert.equal((await finance.entries(workspace, actor)).find(entry => entry.id === linkedEntry.id)?.bank_account_label, linkedEntry.bank_account_label);
    assert.equal((await finance.createEntry(workspace, actor, { direction: 'payable', category: 'supplies', amount_minor: 7_500, bank_account_id: bankAccount.id, operation_key: linkedEntryKey }) as { id: string }).id, linkedEntry.id);
    await assert.rejects(() => finance.createEntry(workspace, actor, { direction: 'payable', category: 'supplies', amount_minor: 7_500, bank_account_id: destinationAccount.id, operation_key: linkedEntryKey }), /chave de operação/i);
    await assert.rejects(() => finance.createEntry(workspace, actor, { direction: 'payable', category: 'supplies', amount_minor: 100, bank_account_id: foreignAccount.id, operation_key: randomUUID() }), /não está disponível/i);
    await finance.voidEntry(workspace, actor, linkedEntry.id);
    await assert.rejects(() => pool!.query("UPDATE gastro_finance_entries SET bank_account_label='conta alterada' WHERE id=$1", [linkedEntry.id]));
    await assert.rejects(() => finance.deleteBankAccount(workspace, actor, bankAccount.id), /lançamentos ou transferências/i);
    const transferKey = randomUUID();
    const transferInput = { source_account_id: bankAccount.id, destination_account_id: destinationAccount.id, amount_minor: 1250, transfer_date: '2026-11-21', note: 'Ajuste administrativo sintético', operation_key: transferKey };
    const concurrent = await Promise.all([finance.createAccountTransfer(workspace, actor, transferInput), finance.createAccountTransfer(workspace, actor, transferInput)]);
    const transfer = concurrent.find(item => !item.replayed)!;
    assert.deepEqual(concurrent.find(item => item.replayed)?.transfer, transfer.transfer);
    assert.equal(auditCalls.filter(action => action === 'gastro_finance.account_transfer.created').length, 1);
    assert.ok(!Object.hasOwn(transfer.transfer, 'request_hash'));
    assert.equal(transfer.replayed, false);
    assert.equal(transfer.transfer.source_account_label, 'Caixinha sintética · Não é Conta Corrente (Ex: Caixinha)');
    assert.equal(transfer.transfer.destination_account_label, 'Reserva sintética · Outro Banco');
    assert.equal(transfer.transfer.amount_minor, '1250');
    assert.equal((await finance.createAccountTransfer(workspace, actor, transferInput)).replayed, true);
    assert.deepEqual(await finance.accountTransfers(workspace, actor), [transfer.transfer]);
    await finance.updateBankAccount(workspace, actor, bankAccount.id, { account_name: 'Caixinha renomeada', bank_name: 'Não é Conta Corrente (Ex: Caixinha)', opening_balance_minor: 0, opening_balance_date: null });
    assert.equal((await finance.accountTransfers(workspace, actor))[0]?.source_account_label, 'Caixinha sintética · Não é Conta Corrente (Ex: Caixinha)');
    assert.equal((await finance.entries(workspace, actor)).find(entry => entry.id === linkedEntry.id)?.bank_account_label, linkedEntry.bank_account_label);
    assert.equal((await finance.bankAccounts(workspace, actor)).find(account => account.id === destinationAccount.id)?.opening_balance_minor, '0');
    assert.equal((await finance.accountTransfers(otherWorkspace, actor)).length, 0);
    assert.deepEqual((await finance.createAccountTransfer(workspace, actor, transferInput)).transfer, transfer.transfer);
    assert.equal(auditCalls.filter(action => action === 'gastro_finance.account_transfer.created').length, 1);
    await assert.rejects(() => finance.createAccountTransfer(workspace, actor, { ...transferInput, amount_minor: 1300 }), /chave de operação/i);
    await assert.rejects(() => finance.createAccountTransfer(workspace, actor, { ...transferInput, operation_key: randomUUID(), destination_account_id: bankAccount.id }), /contas.*diferentes/i);
    await assert.rejects(() => finance.createAccountTransfer(workspace, actor, { ...transferInput, operation_key: randomUUID(), destination_account_id: foreignAccount.id }), /não foram encontradas/i);
    await assert.rejects(() => finance.deleteBankAccount(workspace, actor, bankAccount.id), /transferências registradas/i);
    await assert.rejects(() => finance.deleteBankAccount(workspace, actor, destinationAccount.id), /transferências registradas/i);
    assert.equal((await finance.deleteBankAccount(otherWorkspace, actor, foreignAccount.id)).deleted, true);
    await assert.rejects(() => finance.settle(otherWorkspace, actor, receivable.id, { amount_minor: 1, method: 'pix', operation_key: randomUUID() }), /não encontrado neste workspace/i);
    assert.ok(permissionCalls.includes('plugin.gastro-finance.read'));
    assert.ok(permissionCalls.includes('plugin.gastro-finance.write'));
    const history = await finance.movements(workspace, actor);
    assert.equal(history.length, 5);
    await assert.rejects(() => pool!.query('UPDATE gastro_finance_account_transfers SET amount_minor=0'));
    await assert.rejects(() => pool!.query('DELETE FROM gastro_finance_account_transfers'));
    await assert.rejects(() => pool!.query('UPDATE gastro_finance_movements SET amount_minor=0'));
    await assert.rejects(() => pool!.query('DELETE FROM gastro_finance_movements'));
    await assert.rejects(() => pool!.query("UPDATE gastro_finance_entries SET status='void' WHERE id=$1", [receivable.id]));
  } finally {
    await pool?.end();
    if (server && server.exitCode === null) {
      server.kill('SIGTERM');
      await new Promise<void>(resolve => server!.once('exit', () => resolve()));
    }
    await rm(directory, { recursive: true, force: true });
  }
});
