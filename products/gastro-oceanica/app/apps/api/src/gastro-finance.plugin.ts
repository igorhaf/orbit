import { createHash } from 'node:crypto';
import { Body, Controller, Delete, Get, HttpException, Inject, Injectable, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { AccessService, id } from './access/access';
import type { AccessRequest } from './access/access';
import { Db } from './db';
import { PluginRegistry } from './execution/registries';
import type { PluginDefinition } from './plugins/contract';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxAmountMinor = 99_999_999_999_999;
const categories = ['service', 'supplies', 'facility', 'staff', 'utilities', 'other'] as const;
const paymentMethodTypes = ['boleto', 'credit_card', 'debit_card', 'cash', 'check', 'bank_transfer', 'pix', 'picpay'] as const;
const methods = [...paymentMethodTypes, 'card', 'other'] as const;
const bankNames = ['Não é Conta Corrente (Ex: Caixinha)', 'Banco do Brasil', 'Bradesco', 'Itaú', 'Santander', 'Banco de Brasília', 'Banco do Nordeste', 'Banco Real', 'Banco Safra', 'Bancoob', 'Banestes', 'BankBoston', 'Banpara', 'Banrisul', 'BCN', 'Caixa Econômica', 'Citibank', 'Credisan', 'HSBC', 'Mercantil do Brasil', 'Nossa Caixa', 'Sicoob', 'Sicredi', 'Sudameris', 'Unibanco', 'Viacredi', 'Outro Banco'] as const;
const reversalReasons = ['duplicate', 'entered_in_error', 'refund', 'other'] as const;
type EntryDirection = 'receivable' | 'payable';
type EntryCategory = typeof categories[number];
type SettlementMethod = typeof methods[number];
type PaymentMethodType = typeof paymentMethodTypes[number];
type BankName = typeof bankNames[number];
type ReversalReason = typeof reversalReasons[number];
type EntryInput = { direction?: unknown; category?: unknown; category_id?: unknown; bank_account_id?: unknown; amount_minor?: unknown; due_on?: unknown; operation_key?: unknown };
type CategoryInput = { direction?: unknown; name?: unknown; parent_id?: unknown };
type CategoryUpdateInput = { name?: unknown };
type CostCenterInput = { name?: unknown };
type PaymentMethodInput = { method_type?: unknown; display_name?: unknown };
type PaymentMethodUpdateInput = { display_name?: unknown; enabled?: unknown };
type BankAccountInput = { account_name?: unknown; bank_name?: unknown; opening_balance_minor?: unknown; opening_balance_date?: unknown };
type AccountTransferInput = { source_account_id?: unknown; destination_account_id?: unknown; amount_minor?: unknown; transfer_date?: unknown; note?: unknown; operation_key?: unknown };
type FinanceCategory = { id: string; workspace_id: string; direction: EntryDirection; name: string; parent_id: string | null; created_by: string; updated_by: string; created_at: Date; updated_at: Date };
type FinanceCostCenter = { id: string; workspace_id: string; name: string; created_by: string; updated_by: string; created_at: Date; updated_at: Date };
type FinancePaymentMethod = { id: string; workspace_id: string; method_type: PaymentMethodType; display_name: string; enabled: boolean; created_by: string; updated_by: string; created_at: Date; updated_at: Date };
type FinanceBankAccount = { id: string; workspace_id: string; account_name: string; bank_name: BankName; opening_balance_minor: string; opening_balance_date: string | null; created_by: string; updated_by: string; created_at: Date; updated_at: Date };
type FinanceAccountTransfer = { id: string; workspace_id: string; source_account_id: string; source_account_label: string; destination_account_id: string; destination_account_label: string; amount_minor: string; transfer_date: string; note: string; created_by: string; created_at: Date };
type SettlementInput = { amount_minor?: unknown; method?: unknown; payment_method_id?: unknown; operation_key?: unknown };
type ReversalInput = { reason?: unknown; operation_key?: unknown };
type EntryRow = { id: string; workspace_id: string; direction: EntryDirection; category: string; amount_minor: string; settled_minor: string; balance_minor: string; currency: 'BRL'; due_on: string | null; bank_account_id: string | null; bank_account_label: string | null; status: 'open' | 'partial' | 'settled' | 'void'; created_by: string; created_at: string };
type FinanceSummaryRow = { direction: EntryDirection; entry_count: string; void_count: string; recorded_minor: string; settled_minor: string; outstanding_minor: string };

const fail = (message: string, status = 400): never => { throw new HttpException(message, status); };
const fingerprint = (value: Record<string, unknown>) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const categoryKey = (name: string) => name.normalize('NFKC').toLocaleLowerCase('pt-BR');
const entryProjection = `SELECT e.id,e.workspace_id,e.direction,COALESCE(e.category_label,e.category) AS category,e.amount_minor::text,
    COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)::text AS settled_minor,
    (e.amount_minor-COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0))::text AS balance_minor,
    e.currency,e.due_on,e.bank_account_id,e.bank_account_label,e.created_by,e.created_at,
    CASE WHEN e.status='void' THEN 'void' WHEN COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=0 THEN 'open'
      WHEN COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=e.amount_minor THEN 'settled' ELSE 'partial' END AS status
  FROM gastro_finance_entries e LEFT JOIN gastro_finance_movements m ON m.entry_id=e.id`;

const validDate = (value: unknown) => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`))
    || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) return fail('Data de vencimento inválida.');
  return value;
};
const operationKey = (value: unknown) => {
  if (typeof value !== 'string' || !uuid.test(value)) return fail('Chave de operação inválida.');
  return value;
};
const amount = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > maxAmountMinor) return fail('O valor deve ser um inteiro positivo em centavos dentro do limite permitido.');
  return value;
};
const nonnegativeAmount = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > maxAmountMinor) return fail('O saldo inicial deve ser um inteiro não negativo em centavos dentro do limite permitido.');
  return value;
};

export const gastroFinancePlugin: PluginDefinition = {
  id: 'gastro-finance', name: 'Financeiro administrativo', version: '1.7.0', parentPlugin: 'gastro-clinic', dependencies: ['gastro-clinic'],
  description: 'Lançamentos internos vinculados a conta administrativa, liquidações e estornos auditáveis; não emite documentos fiscais.',
  capabilities: [
    { id: 'read', name: 'Consultar lançamentos financeiros', permissions: ['plugin.gastro-finance.read'] },
    { id: 'write', name: 'Administrar lançamentos financeiros', permissions: ['plugin.gastro-finance.write'] },
  ],
  handlesRoute: path => /^\/gastro-finance(?:\/|$)/.test(path),
  routePermission: () => null,
  contributions: {
    navigation: [{ id: 'gastro-finance', label: 'Financeiro', href: '/gastro-finance', permission: 'plugin.gastro-finance.read', order: 28, group: { id: 'gastro-operations', label: 'Operações', order: 3 }, section: { id: 'daily-operations', label: 'Rotina', order: 0 } }],
    profileSimulationExamples: context => context.permissions.includes('plugin.gastro-finance.read') ? [
      { id: 'receivable-demo', title: 'Serviços administrativos', type: 'A receber', state: 'parcial', description: 'R$ 280,00 fictícios · exercício de consulta somente leitura.', is_demo: true },
      { id: 'payable-demo', title: 'Suprimentos', type: 'A pagar', state: 'em aberto', description: 'R$ 145,00 fictícios · exercício de consulta somente leitura.', is_demo: true },
      { id: 'ledger-summary-demo', title: 'Resumo do livro auxiliar', type: 'indicador financeiro', state: 'somente leitura', description: 'A receber: R$ 280,00 lançados · R$ 75,00 liquidados · R$ 205,00 em aberto. Valores fictícios; nenhum registro financeiro real é consultado.', is_demo: true },
    ] : [],
  },
};

@Injectable()
export class GastroFinanceService {
  constructor(@Inject(Db) private readonly db: Db, @Inject(AccessService) private readonly access: AccessService, @Inject(PluginRegistry) private readonly plugins: PluginRegistry) {}

  private async workspace(user: string, workspaceId: string, write = false) {
    id(workspaceId);
    if (!this.plugins.isEnabled('gastro-finance')) fail('O plugin financeiro ou uma dependência está desativado.', 409);
    await this.access.require(user, `plugin.gastro-finance.${write ? 'write' : 'read'}`, 'workspace', workspaceId);
    if (!await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [workspaceId])) fail('Workspace não encontrado ou arquivado.', 404);
  }

  async bankAccounts(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.db.query<FinanceBankAccount>(`SELECT id,workspace_id,account_name,bank_name,opening_balance_minor::text,opening_balance_date,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_bank_accounts WHERE workspace_id=$1 ORDER BY lower(account_name),bank_name,id`, [workspaceId]);
  }

  async accountTransfers(workspaceId: string, user: string, limit = 200) {
    await this.workspace(user, workspaceId);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 300) fail('Limite de transferências inválido.');
    return this.db.query<FinanceAccountTransfer>(`SELECT id,workspace_id,source_account_id,source_account_label,destination_account_id,destination_account_label,
        amount_minor::text,transfer_date::text,note,created_by,created_at
      FROM gastro_finance_account_transfers WHERE workspace_id=$1 ORDER BY transfer_date DESC,created_at DESC,id DESC LIMIT $2`, [workspaceId, limit]);
  }

  async summary(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.db.query<FinanceSummaryRow>(`WITH entry_balances AS (
        SELECT e.id,e.direction,e.status,e.amount_minor::numeric AS amount_minor,
          COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor::numeric
            WHEN m.movement_type='reversal' THEN -m.amount_minor::numeric ELSE 0 END),0) AS settled_minor
        FROM gastro_finance_entries e
        LEFT JOIN gastro_finance_movements m ON m.entry_id=e.id
        WHERE e.workspace_id=$1
        GROUP BY e.id
      ), classified AS (
        SELECT id,direction,amount_minor,settled_minor,amount_minor-settled_minor AS outstanding_minor,
          CASE WHEN status='void' THEN 'void'
            WHEN settled_minor=0 THEN 'open'
            WHEN settled_minor=amount_minor THEN 'settled'
            ELSE 'partial' END AS effective_status
        FROM entry_balances
      )
      SELECT directions.direction,
        COUNT(c.id) FILTER (WHERE c.effective_status<>'void')::text AS entry_count,
        COUNT(c.id) FILTER (WHERE c.effective_status='void')::text AS void_count,
        COALESCE(SUM(c.amount_minor) FILTER (WHERE c.effective_status<>'void'),0)::text AS recorded_minor,
        COALESCE(SUM(c.settled_minor) FILTER (WHERE c.effective_status<>'void'),0)::text AS settled_minor,
        COALESCE(SUM(c.outstanding_minor) FILTER (WHERE c.effective_status IN ('open','partial')),0)::text AS outstanding_minor
      FROM (VALUES ('receivable'::text),('payable'::text)) AS directions(direction)
      LEFT JOIN classified c ON c.direction=directions.direction
      GROUP BY directions.direction
      ORDER BY CASE directions.direction WHEN 'receivable' THEN 0 ELSE 1 END`, [workspaceId]);
  }

  async createAccountTransfer(workspaceId: string, user: string, input: AccountTransferInput) {
    await this.workspace(user, workspaceId, true);
    const sourceAccountId = id(input.source_account_id), destinationAccountId = id(input.destination_account_id);
    if (sourceAccountId === destinationAccountId) fail('Escolha contas de origem e destino diferentes.');
    const amountMinor = amount(input.amount_minor), transferDate = validDate(input.transfer_date);
    if (!transferDate) fail('Informe a data da transferência.');
    const rawNote = input.note === undefined || input.note === null ? '' : typeof input.note === 'string' ? input.note : fail('Observação inválida.');
    const note = rawNote.trim();
    if (note.length > 240) fail('A observação deve ter até 240 caracteres.');
    const key = operationKey(input.operation_key);
    const command = { source_account_id: sourceAccountId, destination_account_id: destinationAccountId, amount_minor: amountMinor, transfer_date: transferDate, note };
    const requestHash = fingerprint(command), client = await this.db.pool.connect();
    let transferId = '', replayed = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${workspaceId}:${key}`]);
      const previous = (await client.query<{ id: string; request_hash: string }>(
        'SELECT id,request_hash FROM gastro_finance_account_transfers WHERE workspace_id=$1 AND operation_key=$2', [workspaceId, key],
      )).rows[0];
      if (previous) {
        if (previous.request_hash !== requestHash) fail('A chave de operação já foi usada para outra transferência.', 409);
        transferId = previous.id;
        replayed = true;
      } else {
        const accounts = await client.query<{ id: string; account_name: string; bank_name: string }>(`SELECT id,account_name,bank_name FROM gastro_finance_bank_accounts
          WHERE workspace_id=$1 AND id=ANY($2::uuid[]) ORDER BY id FOR UPDATE`, [workspaceId, [sourceAccountId, destinationAccountId]]);
        if (accounts.rows.length !== 2) fail('Uma ou ambas as contas não foram encontradas neste workspace.', 404);
        const source = accounts.rows.find(account => account.id === sourceAccountId)!;
        const destination = accounts.rows.find(account => account.id === destinationAccountId)!;
        const row = (await client.query<{ id: string }>(`INSERT INTO gastro_finance_account_transfers
          (workspace_id,source_account_id,source_account_label,destination_account_id,destination_account_label,amount_minor,transfer_date,note,operation_key,request_hash,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [workspaceId, sourceAccountId, `${source.account_name} · ${source.bank_name}`, destinationAccountId, `${destination.account_name} · ${destination.bank_name}`, amountMinor, transferDate, note, key, requestHash, user])).rows[0];
        if (!row) throw new Error('Account transfer insert returned no row.');
        transferId = row.id;
      }
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
    if (!replayed) await this.access.audit(user, 'gastro_finance.account_transfer.created', transferId);
    const transfer = await this.db.one<FinanceAccountTransfer>(`SELECT id,workspace_id,source_account_id,source_account_label,destination_account_id,destination_account_label,
        amount_minor::text,transfer_date::text,note,created_by,created_at
      FROM gastro_finance_account_transfers WHERE id=$1 AND workspace_id=$2`, [transferId, workspaceId]);
    if (!transfer) throw new Error('Committed account transfer could not be reloaded.');
    return { transfer, replayed };
  }

  async createBankAccount(workspaceId: string, user: string, input: BankAccountInput) {
    await this.workspace(user, workspaceId, true);
    const rawName = typeof input.account_name === 'string' ? input.account_name : fail('Informe um nome para a conta.');
    const accountName = rawName.trim();
    if (!accountName || accountName.length > 80) fail('Informe um nome de conta com até 80 caracteres.');
    if (typeof input.bank_name !== 'string' || !bankNames.includes(input.bank_name as BankName)) fail('Selecione um banco ou tipo de conta válido.');
    const openingBalance = nonnegativeAmount(input.opening_balance_minor ?? 0);
    const openingDate = validDate(input.opening_balance_date);
    try {
      const row = await this.db.one<FinanceBankAccount>(`INSERT INTO gastro_finance_bank_accounts(workspace_id,account_name,normalized_name,bank_name,opening_balance_minor,opening_balance_date,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$7) RETURNING id,workspace_id,account_name,bank_name,opening_balance_minor::text,opening_balance_date,created_by,updated_by,created_at,updated_at`,
      [workspaceId, accountName, categoryKey(accountName), input.bank_name, openingBalance, openingDate, user]);
      if (!row) throw new Error('Bank account insert returned no row.');
      await this.access.audit(user, 'gastro_finance.bank_account.created', row.id);
      return row;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe uma conta com esse nome e banco neste workspace.', 409);
      if ((error as { code?: string }).code === '23503') fail('Workspace ou responsável pela conta inválido.', 400);
      throw error;
    }
  }

  async updateBankAccount(workspaceId: string, user: string, accountId: string, input: BankAccountInput) {
    await this.workspace(user, workspaceId, true); id(accountId);
    const rawName = typeof input.account_name === 'string' ? input.account_name : fail('Informe um nome para a conta.');
    const accountName = rawName.trim();
    if (!accountName || accountName.length > 80) fail('Informe um nome de conta com até 80 caracteres.');
    if (typeof input.bank_name !== 'string' || !bankNames.includes(input.bank_name as BankName)) fail('Selecione um banco ou tipo de conta válido.');
    const openingBalance = nonnegativeAmount(input.opening_balance_minor ?? 0);
    const openingDate = validDate(input.opening_balance_date);
    try {
      const row = await this.db.one<FinanceBankAccount>(`UPDATE gastro_finance_bank_accounts SET account_name=$3,normalized_name=$4,bank_name=$5,opening_balance_minor=$6,opening_balance_date=$7,
        updated_by=$8,updated_at=GREATEST(now(),updated_at+interval '1 microsecond') WHERE id=$1 AND workspace_id=$2
        RETURNING id,workspace_id,account_name,bank_name,opening_balance_minor::text,opening_balance_date,created_by,updated_by,created_at,updated_at`,
      [accountId, workspaceId, accountName, categoryKey(accountName), input.bank_name, openingBalance, openingDate, user]);
      if (!row) throw new HttpException('Conta bancária não encontrada neste workspace.', 404);
      await this.access.audit(user, 'gastro_finance.bank_account.updated', row.id);
      return row;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe uma conta com esse nome e banco neste workspace.', 409);
      throw error;
    }
  }

  async deleteBankAccount(workspaceId: string, user: string, accountId: string) {
    await this.workspace(user, workspaceId, true); id(accountId);
    let row: { id: string } | null;
    try { row = await this.db.one<{ id: string }>('DELETE FROM gastro_finance_bank_accounts WHERE id=$1 AND workspace_id=$2 RETURNING id', [accountId, workspaceId]); }
    catch (error) { if ((error as { code?: string }).code === '23503') fail('A conta possui lançamentos ou transferências registradas e não pode ser removida.', 409); throw error; }
    if (!row) throw new HttpException('Conta bancária não encontrada neste workspace.', 404);
    await this.access.audit(user, 'gastro_finance.bank_account.deleted', row.id);
    return { id: row.id, deleted: true };
  }

  async paymentMethods(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.db.query<FinancePaymentMethod>(`SELECT id,workspace_id,method_type,display_name,enabled,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_payment_methods WHERE workspace_id=$1 ORDER BY method_type,lower(display_name),id`, [workspaceId]);
  }

  async createPaymentMethod(workspaceId: string, user: string, input: PaymentMethodInput) {
    await this.workspace(user, workspaceId, true);
    if (typeof input.method_type !== 'string' || !paymentMethodTypes.includes(input.method_type as PaymentMethodType)) fail('Tipo de forma de pagamento inválido.');
    const rawName = typeof input.display_name === 'string' ? input.display_name : fail('Informe um nome de exibição.');
    const name = rawName.trim();
    if (name.length < 1 || name.length > 80) fail('Informe um nome de exibição com até 80 caracteres.');
    try {
      const row = await this.db.one<FinancePaymentMethod>(`INSERT INTO gastro_finance_payment_methods(workspace_id,method_type,display_name,normalized_name,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$5) RETURNING id,workspace_id,method_type,display_name,enabled,created_by,updated_by,created_at,updated_at`, [workspaceId, input.method_type, name, categoryKey(name), user]);
      if (!row) throw new Error('Payment method insert returned no row.');
      await this.access.audit(user, 'gastro_finance.payment_method.created', JSON.stringify({ id: row.id, method_type: row.method_type }));
      return row;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe uma forma de pagamento com esse nome neste workspace.', 409);
      if ((error as { code?: string }).code === '23503') fail('Workspace ou responsável pela forma de pagamento inválido.', 400);
      throw error;
    }
  }

  async updatePaymentMethod(workspaceId: string, user: string, methodId: string, input: PaymentMethodUpdateInput) {
    await this.workspace(user, workspaceId, true); id(methodId);
    if (input.enabled !== undefined && typeof input.enabled !== 'boolean') fail('Estado da forma de pagamento inválido.');
    if (input.display_name === undefined && input.enabled === undefined) fail('Informe o nome ou o estado da forma de pagamento.');
    let name: string | null = null;
    if (input.display_name !== undefined) {
      const rawName = typeof input.display_name === 'string' ? input.display_name : fail('Informe um nome de exibição.');
      name = rawName.trim();
      if (name.length < 1 || name.length > 80) fail('Informe um nome de exibição com até 80 caracteres.');
    }
    try {
      const row = await this.db.one<FinancePaymentMethod>(`UPDATE gastro_finance_payment_methods SET display_name=COALESCE($3,display_name),normalized_name=COALESCE($4,normalized_name),
        enabled=COALESCE($5,enabled),updated_by=$6,updated_at=GREATEST(now(),updated_at+interval '1 microsecond')
        WHERE id=$1 AND workspace_id=$2 RETURNING id,workspace_id,method_type,display_name,enabled,created_by,updated_by,created_at,updated_at`,
      [methodId, workspaceId, name, name === null ? null : categoryKey(name), input.enabled ?? null, user]);
      if (!row) throw new HttpException('Forma de pagamento não encontrada neste workspace.', 404);
      await this.access.audit(user, 'gastro_finance.payment_method.updated', JSON.stringify({ id: row.id, method_type: row.method_type, enabled: row.enabled }));
      return row;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe uma forma de pagamento com esse nome neste workspace.', 409);
      throw error;
    }
  }

  async categories(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.db.query<FinanceCategory>(`SELECT id,workspace_id,direction,name,parent_id,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_categories WHERE workspace_id=$1 ORDER BY direction,parent_id NULLS FIRST,lower(name),id`, [workspaceId]);
  }

  async costCenters(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.db.query<FinanceCostCenter>(`SELECT id,workspace_id,name,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_cost_centers WHERE workspace_id=$1 ORDER BY lower(name),id`, [workspaceId]);
  }

  async createCostCenter(workspaceId: string, user: string, input: CostCenterInput) {
    await this.workspace(user, workspaceId, true);
    const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
    const name = rawName.trim();
    if (name.length < 1 || name.length > 80) fail('Informe um nome de até 80 caracteres.');
    try {
      const row = await this.db.one<FinanceCostCenter>(`INSERT INTO gastro_finance_cost_centers(workspace_id,name,normalized_name,created_by,updated_by)
        VALUES($1,$2,$3,$4,$4) RETURNING id,workspace_id,name,created_by,updated_by,created_at,updated_at`, [workspaceId, name, categoryKey(name), user]);
      if (!row) throw new Error('Cost center insert returned no row.');
      await this.access.audit(user, 'gastro_finance.cost_center.created', row.id);
      return row;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe um centro de custo com esse nome neste workspace.', 409);
      if ((error as { code?: string }).code === '23503') fail('Workspace ou responsável pelo centro de custo inválido.', 400);
      throw error;
    }
  }

  async updateCostCenter(workspaceId: string, user: string, centerId: string, input: CostCenterInput) {
    await this.workspace(user, workspaceId, true); id(centerId);
    const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
    const name = rawName.trim();
    if (name.length < 1 || name.length > 80) fail('Informe um nome de até 80 caracteres.');
    try {
      const row = await this.db.one<FinanceCostCenter>(`UPDATE gastro_finance_cost_centers SET name=$3,normalized_name=$4,updated_by=$5,updated_at=GREATEST(now(),updated_at+interval '1 microsecond')
        WHERE id=$1 AND workspace_id=$2 RETURNING id,workspace_id,name,created_by,updated_by,created_at,updated_at`, [centerId, workspaceId, name, categoryKey(name), user]);
      if (!row) throw new HttpException('Centro de custo não encontrado neste workspace.', 404);
      await this.access.audit(user, 'gastro_finance.cost_center.updated', row.id);
      return row;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe um centro de custo com esse nome neste workspace.', 409);
      throw error;
    }
  }

  async deleteCostCenter(workspaceId: string, user: string, centerId: string) {
    await this.workspace(user, workspaceId, true); id(centerId);
    const row = await this.db.one<{ id: string }>('DELETE FROM gastro_finance_cost_centers WHERE id=$1 AND workspace_id=$2 RETURNING id', [centerId, workspaceId]);
    if (!row) throw new HttpException('Centro de custo não encontrado neste workspace.', 404);
    await this.access.audit(user, 'gastro_finance.cost_center.deleted', row.id);
    return { id: row.id, deleted: true };
  }

  async createCategory(workspaceId: string, user: string, input: CategoryInput) {
    await this.workspace(user, workspaceId, true);
    if (input.direction !== 'receivable' && input.direction !== 'payable') fail('Tipo de categoria inválido.');
    const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
    if (rawName.trim().length < 1 || rawName.trim().length > 80) fail('Informe um nome de até 80 caracteres.');
    const name = rawName.trim(), normalizedName = categoryKey(name), parentId = input.parent_id === undefined || input.parent_id === null || input.parent_id === '' ? null : id(input.parent_id);
    const client = await this.db.pool.connect();
    let row: FinanceCategory;
    try {
      await client.query('BEGIN');
      if ((await client.query('SELECT id FROM gastro_finance_categories WHERE workspace_id=$1 AND direction=$2 AND normalized_name=$3 FOR UPDATE', [workspaceId, input.direction, normalizedName])).rows[0]) {
        fail('Já existe uma categoria com esse nome neste tipo.', 409);
      }
      if (parentId && !(await client.query('SELECT id FROM gastro_finance_categories WHERE id=$1 AND workspace_id=$2 AND direction=$3 FOR KEY SHARE', [parentId, workspaceId, input.direction])).rows[0]) {
        fail('A categoria mãe precisa ser do mesmo workspace e tipo.', 400);
      }
      row = (await client.query<FinanceCategory>(`INSERT INTO gastro_finance_categories(workspace_id,direction,name,normalized_name,parent_id,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$6,$6) RETURNING id,workspace_id,direction,name,parent_id,created_by,updated_by,created_at,updated_at`, [workspaceId, input.direction, name, normalizedName, parentId, user])).rows[0];
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if ((error as { code?: string }).code === '23505') fail('Já existe uma categoria com esse nome neste tipo.', 409);
      if ((error as { code?: string }).code === '23503') fail('Workspace ou responsável pela categoria inválido.', 400);
      throw error;
    } finally { client.release(); }
    await this.access.audit(user, 'gastro_finance.category.created', JSON.stringify({ id: row.id, direction: row.direction, parent_id: row.parent_id }));
    return row;
  }

  async updateCategory(workspaceId: string, user: string, categoryId: string, input: CategoryUpdateInput) {
    await this.workspace(user, workspaceId, true); id(categoryId);
    const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
    if (rawName.trim().length < 1 || rawName.trim().length > 80) fail('Informe um nome de até 80 caracteres.');
    let row: FinanceCategory | null;
    try {
      row = await this.db.one<FinanceCategory>(`UPDATE gastro_finance_categories SET name=$3,normalized_name=$4,updated_by=$5,updated_at=GREATEST(now(),updated_at+interval '1 microsecond')
        WHERE id=$1 AND workspace_id=$2 RETURNING id,workspace_id,direction,name,parent_id,created_by,updated_by,created_at,updated_at`, [categoryId, workspaceId, rawName.trim(), categoryKey(rawName.trim()), user]);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') fail('Já existe uma categoria com esse nome neste tipo.', 409);
      throw error;
    }
    if (!row) throw new HttpException('Categoria financeira não encontrada neste workspace.', 404);
    await this.access.audit(user, 'gastro_finance.category.updated', JSON.stringify({ id: row.id, direction: row.direction }));
    return row;
  }

  async deleteCategory(workspaceId: string, user: string, categoryId: string) {
    await this.workspace(user, workspaceId, true); id(categoryId);
    try {
      const row = await this.db.one<{ id: string; direction: EntryDirection }>('DELETE FROM gastro_finance_categories WHERE id=$1 AND workspace_id=$2 RETURNING id,direction', [categoryId, workspaceId]);
      if (!row) throw new HttpException('Categoria financeira não encontrada neste workspace.', 404);
      await this.access.audit(user, 'gastro_finance.category.deleted', JSON.stringify({ id: row.id, direction: row.direction }));
      return { id: row.id, deleted: true };
    } catch (error) {
      if ((error as { code?: string }).code === '23503') fail('A categoria possui subcategorias ou lançamentos vinculados e não pode ser removida.', 409);
      throw error;
    }
  }

  async entries(workspaceId: string, user: string, direction = 'all', status = 'all', limit = 200) {
    await this.workspace(user, workspaceId);
    if (!['all', 'receivable', 'payable'].includes(direction) || !['all', 'open', 'partial', 'settled', 'void'].includes(status)
      || !Number.isInteger(limit) || limit < 1 || limit > 500) fail('Filtro financeiro inválido.');
    return this.db.query<EntryRow>(`${entryProjection}
      WHERE e.workspace_id=$1 AND ($2='all' OR e.direction=$2)
      GROUP BY e.id HAVING ($3='all' OR
        ($3='void' AND e.status='void') OR
        ($3='open' AND e.status='open' AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=0) OR
        ($3='partial' AND e.status='open' AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)>0 AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)<e.amount_minor) OR
        ($3='settled' AND e.status='open' AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=e.amount_minor))
      ORDER BY e.created_at DESC,e.id DESC LIMIT $4`, [workspaceId, direction, status, limit]);
  }

  async movements(workspaceId: string, user: string, limit = 200) {
    await this.workspace(user, workspaceId);
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) fail('Limite de histórico inválido.');
    return this.db.query(`SELECT m.id,m.entry_id,m.movement_type,m.amount_minor::text,m.method,m.method_label,m.reverses_id,m.reversal_reason,m.actor_id,m.created_at,e.direction,COALESCE(e.category_label,e.category) AS category,
        EXISTS(SELECT 1 FROM gastro_finance_movements r WHERE r.reverses_id=m.id) AS is_reversed
      FROM gastro_finance_movements m JOIN gastro_finance_entries e ON e.id=m.entry_id
      WHERE m.workspace_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT $2`, [workspaceId, limit]);
  }

  private async entry(client: PoolClient, workspaceId: string, entryId: string) {
    const row = await client.query<EntryRow>(`${entryProjection} WHERE e.workspace_id=$1 AND e.id=$2 GROUP BY e.id`, [workspaceId, entryId]);
    if (!row.rows[0]) fail('Lançamento não encontrado neste workspace.', 404);
    return row.rows[0];
  }

  async createEntry(workspaceId: string, user: string, input: EntryInput) {
    await this.workspace(user, workspaceId, true);
    if (input.direction !== 'receivable' && input.direction !== 'payable') fail('Tipo de lançamento inválido.');
    const customCategoryId = input.category_id === undefined || input.category_id === null || input.category_id === '' ? null : id(input.category_id);
    if (customCategoryId && input.category !== undefined && input.category !== null && input.category !== '') fail('Informe a categoria padrão ou a categoria configurável, não ambas.');
    if (!customCategoryId && (typeof input.category !== 'string' || !categories.includes(input.category as EntryCategory))) fail('Categoria financeira inválida.');
    const bankAccountId = input.bank_account_id === undefined || input.bank_account_id === null || input.bank_account_id === '' ? null : id(input.bank_account_id);
    const amountMinor = amount(input.amount_minor), dueOn = validDate(input.due_on), key = operationKey(input.operation_key);
    const command = { direction: input.direction, category: customCategoryId ? 'custom' : input.category, category_id: customCategoryId, bank_account_id: bankAccountId, amount_minor: amountMinor, due_on: dueOn };
    const requestHash = fingerprint(command), client = await this.db.pool.connect();
    let row: EntryRow, replayed = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${workspaceId}:${key}`]);
      const previous = (await client.query<{ id: string; request_hash: string }>('SELECT id,request_hash FROM gastro_finance_entries WHERE workspace_id=$1 AND operation_key=$2', [workspaceId, key])).rows[0];
      if (previous) {
        if (previous.request_hash !== requestHash) fail('A chave de operação já foi usada para outro lançamento.', 409);
        row = await this.entry(client, workspaceId, previous.id); replayed = true;
      } else {
        let categoryLabel: string | null = null;
        if (customCategoryId) {
          const configured = (await client.query<{ id: string; name: string }>(`SELECT id,name FROM gastro_finance_categories
            WHERE id=$1 AND workspace_id=$2 AND direction=$3 FOR KEY SHARE`, [customCategoryId, workspaceId, input.direction])).rows[0];
          if (!configured) fail('A categoria configurável não está disponível para este tipo neste workspace.', 409);
          categoryLabel = configured.name;
        }
        let bankAccountLabel: string | null = null;
        if (bankAccountId) {
          const account = (await client.query<{ bank_name: BankName; account_name: string }>(`SELECT bank_name,account_name FROM gastro_finance_bank_accounts
            WHERE id=$1 AND workspace_id=$2 FOR SHARE`, [bankAccountId, workspaceId])).rows[0];
          if (!account) fail('A conta bancária não está disponível neste workspace.', 404);
          bankAccountLabel = `${account.bank_name} · ${account.account_name}`;
        }
        const inserted = (await client.query<{ id: string }>(`INSERT INTO gastro_finance_entries(workspace_id,direction,category,category_id,category_label,bank_account_id,bank_account_label,amount_minor,due_on,operation_key,request_hash,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`, [workspaceId, input.direction, customCategoryId ? 'custom' : input.category, customCategoryId, categoryLabel, bankAccountId, bankAccountLabel, amountMinor, dueOn, key, requestHash, user])).rows[0];
        row = await this.entry(client, workspaceId, inserted.id);
      }
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
    if (!replayed) await this.access.audit(user, 'gastro_finance.entry.created', row.id);
    return { ...row, replayed };
  }

  async settle(workspaceId: string, user: string, entryId: string, input: SettlementInput) {
    await this.workspace(user, workspaceId, true); id(entryId);
    const amountMinor = amount(input.amount_minor), key = operationKey(input.operation_key);
    const customMethodId = input.payment_method_id === undefined || input.payment_method_id === null || input.payment_method_id === '' ? null : id(input.payment_method_id);
    if (customMethodId && input.method !== undefined && input.method !== null && input.method !== '') fail('Informe uma forma padrão ou uma forma personalizada, não ambas.');
    if (!customMethodId && (typeof input.method !== 'string' || !methods.includes(input.method as SettlementMethod))) fail('Forma de liquidação inválida.');
    const command = customMethodId
      ? { entry_id: entryId, amount_minor: amountMinor, payment_method_id: customMethodId }
      : { entry_id: entryId, amount_minor: amountMinor, method: input.method };
    const requestHash = fingerprint(command), client = await this.db.pool.connect();
    let movementId = '', entryRow: EntryRow, replayed = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${workspaceId}:${key}`]);
      const previous = (await client.query<{ id: string; entry_id: string; request_hash: string }>('SELECT id,entry_id,request_hash FROM gastro_finance_movements WHERE workspace_id=$1 AND operation_key=$2', [workspaceId, key])).rows[0];
      if (previous) {
        if (previous.request_hash !== requestHash) fail('A chave de operação já foi usada para outro movimento.', 409);
        if (previous.entry_id !== entryId) fail('A chave de operação pertence a outro lançamento.', 409);
        movementId = previous.id; replayed = true;
      } else {
        let method = input.method as SettlementMethod;
        let methodLabel: string | null = null;
        if (customMethodId) {
          const configured = (await client.query<{ method_type: PaymentMethodType; display_name: string }>(`SELECT method_type,display_name FROM gastro_finance_payment_methods
            WHERE id=$1 AND workspace_id=$2 AND enabled=true FOR KEY SHARE`, [customMethodId, workspaceId])).rows[0];
          if (!configured) fail('A forma de pagamento personalizada está desativada ou indisponível neste workspace.', 409);
          method = configured.method_type;
          methodLabel = configured.display_name;
        }
        const locked = (await client.query<{ id: string; workspace_id: string; status: string; amount_minor: string }>('SELECT id,workspace_id,status,amount_minor::text FROM gastro_finance_entries WHERE id=$1 AND workspace_id=$2 FOR UPDATE', [entryId, workspaceId])).rows[0];
        if (!locked) fail('Lançamento não encontrado neste workspace.', 404);
        if (locked.status !== 'open') fail('O lançamento está anulado e não aceita liquidações.', 409);
        const balance = await client.query<{ balance_minor: string }>(`SELECT (e.amount_minor-COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0))::text AS balance_minor
          FROM gastro_finance_entries e LEFT JOIN gastro_finance_movements m ON m.entry_id=e.id WHERE e.id=$1 GROUP BY e.id`, [entryId]);
        if (amountMinor > Number(balance.rows[0]?.balance_minor ?? 0)) fail('O valor excede o saldo em aberto.', 409);
        movementId = (await client.query<{ id: string }>(`INSERT INTO gastro_finance_movements(workspace_id,entry_id,movement_type,amount_minor,method,custom_method_id,method_label,operation_key,request_hash,actor_id)
          VALUES($1,$2,'settlement',$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [workspaceId, entryId, amountMinor, method, customMethodId, methodLabel, key, requestHash, user])).rows[0].id;
      }
      entryRow = await this.entry(client, workspaceId, entryId);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
    if (!replayed) await this.access.audit(user, 'gastro_finance.settlement.created', movementId);
    return { entry: entryRow!, movement_id: movementId, replayed };
  }

  async reverse(workspaceId: string, user: string, movementId: string, input: ReversalInput) {
    await this.workspace(user, workspaceId, true); id(movementId);
    const key = operationKey(input.operation_key);
    if (typeof input.reason !== 'string' || !reversalReasons.includes(input.reason as ReversalReason)) fail('Motivo de estorno inválido.');
    const command = { movement_id: movementId, reason: input.reason }, requestHash = fingerprint(command), client = await this.db.pool.connect();
    let reversalId = '', replayed = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${workspaceId}:${key}`]);
      const previous = (await client.query<{ id: string; reverses_id: string | null; request_hash: string }>('SELECT id,reverses_id,request_hash FROM gastro_finance_movements WHERE workspace_id=$1 AND operation_key=$2', [workspaceId, key])).rows[0];
      if (previous) {
        if (previous.request_hash !== requestHash || previous.reverses_id !== movementId) fail('A chave de operação já foi usada para outro movimento.', 409);
        reversalId = previous.id; replayed = true;
      } else {
        const original = (await client.query<{ id: string; entry_id: string; amount_minor: string; method: SettlementMethod; custom_method_id: string | null; method_label: string | null; movement_type: string }>(`SELECT id,entry_id,amount_minor::text,method,custom_method_id,method_label,movement_type
          FROM gastro_finance_movements WHERE id=$1 AND workspace_id=$2`, [movementId, workspaceId])).rows[0];
        if (!original || original.movement_type !== 'settlement') fail('Liquidação não encontrada neste workspace.', 404);
        await client.query('SELECT id FROM gastro_finance_entries WHERE id=$1 AND workspace_id=$2 FOR UPDATE', [original.entry_id, workspaceId]);
        if (await client.query('SELECT id FROM gastro_finance_movements WHERE reverses_id=$1', [movementId]).then(result => result.rows[0])) fail('Esta liquidação já foi estornada.', 409);
        reversalId = (await client.query<{ id: string }>(`INSERT INTO gastro_finance_movements(workspace_id,entry_id,movement_type,amount_minor,method,custom_method_id,method_label,operation_key,request_hash,reverses_id,reversal_reason,actor_id)
          VALUES($1,$2,'reversal',$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [workspaceId, original.entry_id, original.amount_minor, original.method, original.custom_method_id, original.method_label, key, requestHash, movementId, input.reason, user])).rows[0].id;
      }
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
    if (!replayed) await this.access.audit(user, 'gastro_finance.settlement.reversed', reversalId);
    return { id: reversalId, replayed };
  }

  async voidEntry(workspaceId: string, user: string, entryId: string) {
    await this.workspace(user, workspaceId, true); id(entryId);
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const entry = (await client.query<{ id: string; status: string }>('SELECT id,status FROM gastro_finance_entries WHERE id=$1 AND workspace_id=$2 FOR UPDATE', [entryId, workspaceId])).rows[0];
      if (!entry) fail('Lançamento não encontrado neste workspace.', 404);
      if (entry.status !== 'open') fail('Somente lançamentos abertos podem ser anulados.', 409);
      if ((await client.query('SELECT id FROM gastro_finance_movements WHERE entry_id=$1 LIMIT 1', [entryId])).rows.length) fail('Lançamentos com histórico financeiro não podem ser anulados.', 409);
      await client.query("UPDATE gastro_finance_entries SET status='void' WHERE id=$1 AND workspace_id=$2", [entryId, workspaceId]);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
    await this.access.audit(user, 'gastro_finance.entry.voided', entryId);
    return { id: entryId, status: 'void' };
  }
}

@Controller('gastro-finance')
export class GastroFinanceController {
  constructor(@Inject(GastroFinanceService) private readonly finance: GastroFinanceService) {}
  @Get('workspaces/:workspace/summary') summary(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.finance.summary(workspace, String(req.orbitUser)); }
  @Get('workspaces/:workspace/bank-accounts') bankAccounts(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.finance.bankAccounts(workspace, String(req.orbitUser)); }
  @Get('workspaces/:workspace/account-transfers') accountTransfers(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Query('limit') limit?: string) { return this.finance.accountTransfers(workspace, String(req.orbitUser), limit === undefined ? 200 : Number(limit)); }
  @Post('workspaces/:workspace/account-transfers') createAccountTransfer(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: AccountTransferInput) { return this.finance.createAccountTransfer(workspace, String(req.orbitUser), body); }
  @Post('workspaces/:workspace/bank-accounts') createBankAccount(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: BankAccountInput) { return this.finance.createBankAccount(workspace, String(req.orbitUser), body); }
  @Patch('workspaces/:workspace/bank-accounts/:id') updateBankAccount(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') account: string, @Body() body: BankAccountInput) { return this.finance.updateBankAccount(workspace, String(req.orbitUser), account, body); }
  @Delete('workspaces/:workspace/bank-accounts/:id') deleteBankAccount(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') account: string) { return this.finance.deleteBankAccount(workspace, String(req.orbitUser), account); }
  @Get('workspaces/:workspace/payment-methods') paymentMethods(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.finance.paymentMethods(workspace, String(req.orbitUser)); }
  @Post('workspaces/:workspace/payment-methods') createPaymentMethod(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: PaymentMethodInput) { return this.finance.createPaymentMethod(workspace, String(req.orbitUser), body); }
  @Patch('workspaces/:workspace/payment-methods/:id') updatePaymentMethod(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') method: string, @Body() body: PaymentMethodUpdateInput) { return this.finance.updatePaymentMethod(workspace, String(req.orbitUser), method, body); }
  @Get('workspaces/:workspace/categories') categories(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.finance.categories(workspace, String(req.orbitUser)); }
  @Get('workspaces/:workspace/cost-centers') costCenters(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.finance.costCenters(workspace, String(req.orbitUser)); }
  @Post('workspaces/:workspace/cost-centers') createCostCenter(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: CostCenterInput) { return this.finance.createCostCenter(workspace, String(req.orbitUser), body); }
  @Patch('workspaces/:workspace/cost-centers/:id') updateCostCenter(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') center: string, @Body() body: CostCenterInput) { return this.finance.updateCostCenter(workspace, String(req.orbitUser), center, body); }
  @Delete('workspaces/:workspace/cost-centers/:id') deleteCostCenter(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') center: string) { return this.finance.deleteCostCenter(workspace, String(req.orbitUser), center); }
  @Post('workspaces/:workspace/categories') createCategory(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: CategoryInput) { return this.finance.createCategory(workspace, String(req.orbitUser), body); }
  @Patch('workspaces/:workspace/categories/:id') updateCategory(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') category: string, @Body() body: CategoryUpdateInput) { return this.finance.updateCategory(workspace, String(req.orbitUser), category, body); }
  @Delete('workspaces/:workspace/categories/:id') deleteCategory(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') category: string) { return this.finance.deleteCategory(workspace, String(req.orbitUser), category); }
  @Get('workspaces/:workspace/entries') entries(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Query('direction') direction?: string, @Query('status') status?: string, @Query('limit') limit?: string) { return this.finance.entries(workspace, String(req.orbitUser), direction, status, limit === undefined ? 200 : Number(limit)); }
  @Post('workspaces/:workspace/entries') createEntry(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: EntryInput) { return this.finance.createEntry(workspace, String(req.orbitUser), body); }
  @Post('workspaces/:workspace/entries/:id/settlements') settle(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') entry: string, @Body() body: SettlementInput) { return this.finance.settle(workspace, String(req.orbitUser), entry, body); }
  @Post('workspaces/:workspace/entries/:id/void') voidEntry(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') entry: string) { return this.finance.voidEntry(workspace, String(req.orbitUser), entry); }
  @Get('workspaces/:workspace/movements') movements(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Query('limit') limit?: string) { return this.finance.movements(workspace, String(req.orbitUser), limit === undefined ? 200 : Number(limit)); }
  @Post('workspaces/:workspace/movements/:id/reversal') reverse(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Param('id') movement: string, @Body() body: ReversalInput) { return this.finance.reverse(workspace, String(req.orbitUser), movement, body); }
}
