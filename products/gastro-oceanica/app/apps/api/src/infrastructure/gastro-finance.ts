import type {
  EntryDirection,
  EntryCategory,
  ReversalReason,
  SettlementMethod,
  PaymentMethodType,
  BankName,
  FinanceCategory,
  FinanceCostCenter,
  FinancePaymentMethod,
  FinanceBankAccount,
  FinanceAccountTransfer,
  EntryRow,
  FinanceSummaryRow,
} from '../domain/gastro-finance';
import type { PoolClient } from 'pg';
import { Db } from '../db';

import type { FinanceStore, FinanceTransaction } from '../ports/gastro-finance';
const entryProjection = `SELECT e.id,e.workspace_id,e.direction,COALESCE(e.category_label,e.category) AS category,e.amount_minor::text,
    COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)::text AS settled_minor,
    (e.amount_minor-COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0))::text AS balance_minor,
    e.currency,e.due_on,e.bank_account_id,e.bank_account_label,e.created_by,e.created_at,
    CASE WHEN e.status='void' THEN 'void' WHEN COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=0 THEN 'open'
      WHEN COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=e.amount_minor THEN 'settled' ELSE 'partial' END AS status
  FROM gastro_finance_entries e LEFT JOIN gastro_finance_movements m ON m.entry_id=e.id`;

const transferColumns =
  'id,workspace_id,source_account_id,source_account_label,destination_account_id,destination_account_label,amount_minor::text,transfer_date::text,note,created_by,created_at';
export class PostgresFinance implements FinanceStore {
  constructor(private readonly db: Db) {}
  blockedDeletion(error: unknown) {
    const code = (error as { code?: string } | null)?.code;
    return code === '23503' || code === '23001';
  }

  duplicate(error: unknown) {
    return (error as { code?: string } | null)?.code === '23505';
  }
  foreignKey(error: unknown) {
    return (error as { code?: string } | null)?.code === '23503';
  }
  async transaction<T>(run: (tx: FinanceTransaction) => Promise<T>): Promise<T> {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await run(new PostgresFinanceTransaction(client));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
  async activeWorkspace(workspaceId: string) {
    return this.db.one<Record<string, unknown>>('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [
      workspaceId,
    ]);
  }
  async bankAccounts(workspaceId: string) {
    return this.db.query<FinanceBankAccount>(
      `SELECT id,workspace_id,account_name,bank_name,opening_balance_minor::text,opening_balance_date,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_bank_accounts WHERE workspace_id=$1 ORDER BY lower(account_name),bank_name,id`,
      [workspaceId],
    );
  }
  async transfers(workspaceId: string, limit: number) {
    return this.db.query<FinanceAccountTransfer>(
      `SELECT ${transferColumns} FROM gastro_finance_account_transfers WHERE workspace_id=$1 ORDER BY transfer_date DESC,created_at DESC,id DESC LIMIT $2`,
      [workspaceId, limit],
    );
  }
  async summary(workspaceId: string) {
    return this.db.query<FinanceSummaryRow>(
      `WITH entry_balances AS (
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
      ORDER BY CASE directions.direction WHEN 'receivable' THEN 0 ELSE 1 END`,
      [workspaceId],
    );
  }
  async insertAccount(
    workspaceId: string,
    accountName: string,
    normalizedName: string,
    bankName: BankName,
    openingBalance: number,
    openingDate: string | null,
    user: string,
  ) {
    return this.db.one<FinanceBankAccount>(
      `INSERT INTO gastro_finance_bank_accounts(workspace_id,account_name,normalized_name,bank_name,opening_balance_minor,opening_balance_date,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$7) RETURNING id,workspace_id,account_name,bank_name,opening_balance_minor::text,opening_balance_date,created_by,updated_by,created_at,updated_at`,
      [workspaceId, accountName, normalizedName, bankName, openingBalance, openingDate, user],
    );
  }
  async updateAccount(
    accountId: string,
    workspaceId: string,
    accountName: string,
    normalizedName: string,
    bankName: BankName,
    openingBalance: number,
    openingDate: string | null,
    user: string,
  ) {
    return this.db.one<FinanceBankAccount>(
      `UPDATE gastro_finance_bank_accounts SET account_name=$3,normalized_name=$4,bank_name=$5,opening_balance_minor=$6,opening_balance_date=$7,
        updated_by=$8,updated_at=GREATEST(now(),updated_at+interval '1 microsecond') WHERE id=$1 AND workspace_id=$2
        RETURNING id,workspace_id,account_name,bank_name,opening_balance_minor::text,opening_balance_date,created_by,updated_by,created_at,updated_at`,
      [accountId, workspaceId, accountName, normalizedName, bankName, openingBalance, openingDate, user],
    );
  }
  async deleteAccount(accountId: string, workspaceId: string) {
    return this.db.one<{ id: string }>(
      'DELETE FROM gastro_finance_bank_accounts WHERE id=$1 AND workspace_id=$2 RETURNING id',
      [accountId, workspaceId],
    );
  }
  async paymentMethods(workspaceId: string) {
    return this.db.query<FinancePaymentMethod>(
      `SELECT id,workspace_id,method_type,display_name,enabled,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_payment_methods WHERE workspace_id=$1 ORDER BY method_type,lower(display_name),id`,
      [workspaceId],
    );
  }
  async insertMethod(
    workspaceId: string,
    methodType: PaymentMethodType,
    name: string,
    normalizedName: string,
    user: string,
  ) {
    return this.db.one<FinancePaymentMethod>(
      `INSERT INTO gastro_finance_payment_methods(workspace_id,method_type,display_name,normalized_name,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$5) RETURNING id,workspace_id,method_type,display_name,enabled,created_by,updated_by,created_at,updated_at`,
      [workspaceId, methodType, name, normalizedName, user],
    );
  }
  async updateMethod(
    methodId: string,
    workspaceId: string,
    name: string | null,
    normalizedName: string | null,
    enabled: boolean | null,
    user: string,
  ) {
    return this.db.one<FinancePaymentMethod>(
      `UPDATE gastro_finance_payment_methods SET display_name=COALESCE($3,display_name),normalized_name=COALESCE($4,normalized_name),
        enabled=COALESCE($5,enabled),updated_by=$6,updated_at=GREATEST(now(),updated_at+interval '1 microsecond')
        WHERE id=$1 AND workspace_id=$2 RETURNING id,workspace_id,method_type,display_name,enabled,created_by,updated_by,created_at,updated_at`,
      [methodId, workspaceId, name, normalizedName, enabled, user],
    );
  }
  async categories(workspaceId: string) {
    return this.db.query<FinanceCategory>(
      `SELECT id,workspace_id,direction,name,parent_id,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_categories WHERE workspace_id=$1 ORDER BY direction,parent_id NULLS FIRST,lower(name),id`,
      [workspaceId],
    );
  }
  async costCenters(workspaceId: string) {
    return this.db.query<FinanceCostCenter>(
      `SELECT id,workspace_id,name,created_by,updated_by,created_at,updated_at
      FROM gastro_finance_cost_centers WHERE workspace_id=$1 ORDER BY lower(name),id`,
      [workspaceId],
    );
  }
  async insertCenter(workspaceId: string, name: string, normalizedName: string, user: string) {
    return this.db.one<FinanceCostCenter>(
      `INSERT INTO gastro_finance_cost_centers(workspace_id,name,normalized_name,created_by,updated_by)
        VALUES($1,$2,$3,$4,$4) RETURNING id,workspace_id,name,created_by,updated_by,created_at,updated_at`,
      [workspaceId, name, normalizedName, user],
    );
  }
  async updateCenter(centerId: string, workspaceId: string, name: string, normalizedName: string, user: string) {
    return this.db.one<FinanceCostCenter>(
      `UPDATE gastro_finance_cost_centers SET name=$3,normalized_name=$4,updated_by=$5,updated_at=GREATEST(now(),updated_at+interval '1 microsecond')
        WHERE id=$1 AND workspace_id=$2 RETURNING id,workspace_id,name,created_by,updated_by,created_at,updated_at`,
      [centerId, workspaceId, name, normalizedName, user],
    );
  }
  async deleteCenter(centerId: string, workspaceId: string) {
    return this.db.one<{ id: string }>(
      'DELETE FROM gastro_finance_cost_centers WHERE id=$1 AND workspace_id=$2 RETURNING id',
      [centerId, workspaceId],
    );
  }
  async updateCategory(categoryId: string, workspaceId: string, name: string, normalizedName: string, user: string) {
    return this.db.one<FinanceCategory>(
      `UPDATE gastro_finance_categories SET name=$3,normalized_name=$4,updated_by=$5,updated_at=GREATEST(now(),updated_at+interval '1 microsecond')
        WHERE id=$1 AND workspace_id=$2 RETURNING id,workspace_id,direction,name,parent_id,created_by,updated_by,created_at,updated_at`,
      [categoryId, workspaceId, name, normalizedName, user],
    );
  }
  async deleteCategory(categoryId: string, workspaceId: string) {
    return this.db.one<{ id: string; direction: EntryDirection }>(
      'DELETE FROM gastro_finance_categories WHERE id=$1 AND workspace_id=$2 RETURNING id,direction',
      [categoryId, workspaceId],
    );
  }
  async entries(workspaceId: string, direction: string, status: string, limit: number) {
    return this.db.query<EntryRow>(
      `${entryProjection}
      WHERE e.workspace_id=$1 AND ($2='all' OR e.direction=$2)
      GROUP BY e.id HAVING ($3='all' OR
        ($3='void' AND e.status='void') OR
        ($3='open' AND e.status='open' AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=0) OR
        ($3='partial' AND e.status='open' AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)>0 AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)<e.amount_minor) OR
        ($3='settled' AND e.status='open' AND COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0)=e.amount_minor))
      ORDER BY e.created_at DESC,e.id DESC LIMIT $4`,
      [workspaceId, direction, status, limit],
    );
  }
  async movements(workspaceId: string, limit: number) {
    return this.db.query<Record<string, unknown>>(
      `SELECT m.id,m.entry_id,m.movement_type,m.amount_minor::text,m.method,m.method_label,m.reverses_id,m.reversal_reason,m.actor_id,m.created_at,e.direction,COALESCE(e.category_label,e.category) AS category,
        EXISTS(SELECT 1 FROM gastro_finance_movements r WHERE r.reverses_id=m.id) AS is_reversed
      FROM gastro_finance_movements m JOIN gastro_finance_entries e ON e.id=m.entry_id
      WHERE m.workspace_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT $2`,
      [workspaceId, limit],
    );
  }
}
class PostgresFinanceTransaction implements FinanceTransaction {
  constructor(private readonly client: PoolClient) {}
  async lockOperation(operation: string) {
    return (
      await this.client.query<Record<string, unknown>>('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        operation,
      ])
    ).rows;
  }
  async priorTransfer(workspaceId: string, key: string) {
    const { rows } = await this.client.query<FinanceAccountTransfer & { request_hash: string }>(
      `SELECT ${transferColumns},request_hash FROM gastro_finance_account_transfers WHERE workspace_id=$1 AND operation_key=$2`,
      [workspaceId, key],
    );
    return rows.map(({ request_hash, ...transfer }) => ({ request_hash, transfer }));
  }
  async lockAccounts(workspaceId: string, accountIds: string[]) {
    return (
      await this.client.query<{ id: string; account_name: string; bank_name: string }>(
        `SELECT id,account_name,bank_name FROM gastro_finance_bank_accounts
          WHERE workspace_id=$1 AND id=ANY($2::uuid[]) ORDER BY id FOR UPDATE`,
        [workspaceId, accountIds],
      )
    ).rows;
  }
  async insertTransfer(
    workspaceId: string,
    sourceAccountId: string,
    sourceLabel: string,
    destinationAccountId: string,
    destinationLabel: string,
    amountMinor: number,
    transferDate: string | null,
    note: string,
    key: string,
    requestHash: string,
    user: string,
  ) {
    return (
      await this.client.query<FinanceAccountTransfer>(
        `INSERT INTO gastro_finance_account_transfers
          (workspace_id,source_account_id,source_account_label,destination_account_id,destination_account_label,amount_minor,transfer_date,note,operation_key,request_hash,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING ${transferColumns}`,
        [
          workspaceId,
          sourceAccountId,
          sourceLabel,
          destinationAccountId,
          destinationLabel,
          amountMinor,
          transferDate,
          note,
          key,
          requestHash,
          user,
        ],
      )
    ).rows;
  }
  async lockCategoryName(workspaceId: string, direction: EntryDirection, normalizedName: string) {
    return (
      await this.client.query<Record<string, unknown>>(
        'SELECT id FROM gastro_finance_categories WHERE workspace_id=$1 AND direction=$2 AND normalized_name=$3 FOR UPDATE',
        [workspaceId, direction, normalizedName],
      )
    ).rows;
  }
  async parentCategory(parentId: string, workspaceId: string, direction: EntryDirection) {
    return (
      await this.client.query<Record<string, unknown>>(
        'SELECT id FROM gastro_finance_categories WHERE id=$1 AND workspace_id=$2 AND direction=$3 FOR KEY SHARE',
        [parentId, workspaceId, direction],
      )
    ).rows;
  }
  async insertCategory(
    workspaceId: string,
    direction: EntryDirection,
    name: string,
    normalizedName: string,
    parentId: string | null,
    user: string,
  ) {
    return (
      await this.client.query<FinanceCategory>(
        `INSERT INTO gastro_finance_categories(workspace_id,direction,name,normalized_name,parent_id,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$6,$6) RETURNING id,workspace_id,direction,name,parent_id,created_by,updated_by,created_at,updated_at`,
        [workspaceId, direction, name, normalizedName, parentId, user],
      )
    ).rows;
  }
  async entry(workspaceId: string, entryId: string) {
    return (
      await this.client.query<EntryRow>(`${entryProjection} WHERE e.workspace_id=$1 AND e.id=$2 GROUP BY e.id`, [
        workspaceId,
        entryId,
      ])
    ).rows;
  }
  async priorEntry(workspaceId: string, key: string) {
    return (
      await this.client.query<{ id: string; request_hash: string }>(
        'SELECT id,request_hash FROM gastro_finance_entries WHERE workspace_id=$1 AND operation_key=$2',
        [workspaceId, key],
      )
    ).rows;
  }
  async configuredCategory(customCategoryId: string, workspaceId: string, direction: EntryDirection) {
    return (
      await this.client.query<{ id: string; name: string }>(
        `SELECT id,name FROM gastro_finance_categories
            WHERE id=$1 AND workspace_id=$2 AND direction=$3 FOR KEY SHARE`,
        [customCategoryId, workspaceId, direction],
      )
    ).rows;
  }
  async configuredAccount(bankAccountId: string, workspaceId: string) {
    return (
      await this.client.query<{ bank_name: BankName; account_name: string }>(
        `SELECT bank_name,account_name FROM gastro_finance_bank_accounts
            WHERE id=$1 AND workspace_id=$2 FOR SHARE`,
        [bankAccountId, workspaceId],
      )
    ).rows;
  }
  async insertEntry(
    workspaceId: string,
    direction: EntryDirection,
    category: EntryCategory | 'custom',
    customCategoryId: string | null,
    categoryLabel: string | null,
    bankAccountId: string | null,
    bankAccountLabel: string | null,
    amountMinor: number,
    dueOn: string | null,
    key: string,
    requestHash: string,
    user: string,
  ) {
    return (
      await this.client.query<{ id: string }>(
        `INSERT INTO gastro_finance_entries(workspace_id,direction,category,category_id,category_label,bank_account_id,bank_account_label,amount_minor,due_on,operation_key,request_hash,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [
          workspaceId,
          direction,
          category,
          customCategoryId,
          categoryLabel,
          bankAccountId,
          bankAccountLabel,
          amountMinor,
          dueOn,
          key,
          requestHash,
          user,
        ],
      )
    ).rows;
  }
  async priorSettlement(workspaceId: string, key: string) {
    return (
      await this.client.query<{ id: string; entry_id: string; request_hash: string }>(
        'SELECT id,entry_id,request_hash FROM gastro_finance_movements WHERE workspace_id=$1 AND operation_key=$2',
        [workspaceId, key],
      )
    ).rows;
  }
  async enabledMethod(customMethodId: string, workspaceId: string) {
    return (
      await this.client.query<{ method_type: PaymentMethodType; display_name: string }>(
        `SELECT method_type,display_name FROM gastro_finance_payment_methods
            WHERE id=$1 AND workspace_id=$2 AND enabled=true FOR KEY SHARE`,
        [customMethodId, workspaceId],
      )
    ).rows;
  }
  async lockEntry(entryId: string, workspaceId: string) {
    return (
      await this.client.query<{ id: string; workspace_id: string; status: string; amount_minor: string }>(
        'SELECT id,workspace_id,status,amount_minor::text FROM gastro_finance_entries WHERE id=$1 AND workspace_id=$2 FOR UPDATE',
        [entryId, workspaceId],
      )
    ).rows;
  }
  async balance(entryId: string) {
    return (
      await this.client.query<{ balance_minor: string }>(
        `SELECT (e.amount_minor-COALESCE(SUM(CASE WHEN m.movement_type='settlement' THEN m.amount_minor ELSE -m.amount_minor END),0))::text AS balance_minor
          FROM gastro_finance_entries e LEFT JOIN gastro_finance_movements m ON m.entry_id=e.id WHERE e.id=$1 GROUP BY e.id`,
        [entryId],
      )
    ).rows;
  }
  async insertSettlement(
    workspaceId: string,
    entryId: string,
    amountMinor: number,
    method: string,
    customMethodId: string | null,
    methodLabel: string | null,
    key: string,
    requestHash: string,
    user: string,
  ) {
    return (
      await this.client.query<{ id: string }>(
        `INSERT INTO gastro_finance_movements(workspace_id,entry_id,movement_type,amount_minor,method,custom_method_id,method_label,operation_key,request_hash,actor_id)
          VALUES($1,$2,'settlement',$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [workspaceId, entryId, amountMinor, method, customMethodId, methodLabel, key, requestHash, user],
      )
    ).rows;
  }
  async priorReversal(workspaceId: string, key: string) {
    return (
      await this.client.query<{ id: string; reverses_id: string | null; request_hash: string }>(
        'SELECT id,reverses_id,request_hash FROM gastro_finance_movements WHERE workspace_id=$1 AND operation_key=$2',
        [workspaceId, key],
      )
    ).rows;
  }
  async originalMovement(movementId: string, workspaceId: string) {
    return (
      await this.client.query<{
        id: string;
        entry_id: string;
        amount_minor: string;
        method: SettlementMethod;
        custom_method_id: string | null;
        method_label: string | null;
        movement_type: string;
      }>(
        `SELECT id,entry_id,amount_minor::text,method,custom_method_id,method_label,movement_type
          FROM gastro_finance_movements WHERE id=$1 AND workspace_id=$2`,
        [movementId, workspaceId],
      )
    ).rows;
  }
  async lockOriginalEntry(entryId: string, workspaceId: string) {
    return (
      await this.client.query<Record<string, unknown>>(
        'SELECT id FROM gastro_finance_entries WHERE id=$1 AND workspace_id=$2 FOR UPDATE',
        [entryId, workspaceId],
      )
    ).rows;
  }
  async reversal(movementId: string) {
    return (
      await this.client.query<Record<string, unknown>>('SELECT id FROM gastro_finance_movements WHERE reverses_id=$1', [
        movementId,
      ])
    ).rows;
  }
  async insertReversal(
    workspaceId: string,
    entryId: string,
    amountMinor: string,
    method: string,
    customMethodId: string | null,
    methodLabel: string | null,
    key: string,
    requestHash: string,
    movementId: string,
    reason: ReversalReason,
    user: string,
  ) {
    return (
      await this.client.query<{ id: string }>(
        `INSERT INTO gastro_finance_movements(workspace_id,entry_id,movement_type,amount_minor,method,custom_method_id,method_label,operation_key,request_hash,reverses_id,reversal_reason,actor_id)
          VALUES($1,$2,'reversal',$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [
          workspaceId,
          entryId,
          amountMinor,
          method,
          customMethodId,
          methodLabel,
          key,
          requestHash,
          movementId,
          reason,
          user,
        ],
      )
    ).rows;
  }
  async lockForVoid(entryId: string, workspaceId: string) {
    return (
      await this.client.query<{ id: string; status: string }>(
        'SELECT id,status FROM gastro_finance_entries WHERE id=$1 AND workspace_id=$2 FOR UPDATE',
        [entryId, workspaceId],
      )
    ).rows;
  }
  async firstMovement(entryId: string) {
    return (
      await this.client.query<Record<string, unknown>>(
        'SELECT id FROM gastro_finance_movements WHERE entry_id=$1 LIMIT 1',
        [entryId],
      )
    ).rows;
  }
  async voidEntry(entryId: string, workspaceId: string) {
    return (
      await this.client.query<Record<string, unknown>>(
        "UPDATE gastro_finance_entries SET status='void' WHERE id=$1 AND workspace_id=$2",
        [entryId, workspaceId],
      )
    ).rows;
  }
}
