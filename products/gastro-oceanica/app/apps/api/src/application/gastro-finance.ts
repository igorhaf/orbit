import type {
  EntryDirection,
  SettlementMethod,
  EntryInput,
  CategoryInput,
  CategoryUpdateInput,
  CostCenterInput,
  PaymentMethodInput,
  PaymentMethodUpdateInput,
  BankAccountInput,
  AccountTransferInput,
  FinanceCategory,
  SettlementInput,
  ReversalInput,
} from '../domain/gastro-finance';
import { financePolicy } from '../domain/gastro-finance';
import type { FinanceHost, FinanceStore, FinanceTransaction } from '../ports/gastro-finance';
export class GastroFinanceUseCases {
  private readonly rules;
  constructor(
    private readonly store: FinanceStore,
    private readonly host: FinanceHost,
  ) {
    this.rules = financePolicy(host.fail, host.id);
  }
  private async workspace(user: string, workspaceId: string, write = false) {
    this.host.id(workspaceId);
    if (!this.host.enabled()) this.host.fail('O plugin financeiro ou uma dependência está desativado.', 409);
    await this.host.require(user, `plugin.gastro-finance.${write ? 'write' : 'read'}`, 'workspace', workspaceId);
    if (!(await this.store.activeWorkspace(workspaceId))) this.host.fail('Workspace não encontrado ou arquivado.', 404);
  }

  async bankAccounts(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.store.bankAccounts(workspaceId);
  }

  async accountTransfers(workspaceId: string, user: string, limit = 200) {
    await this.workspace(user, workspaceId);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 300) this.host.fail('Limite de transferências inválido.');
    return this.store.transfers(workspaceId, limit);
  }

  async summary(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.store.summary(workspaceId);
  }

  async createAccountTransfer(workspaceId: string, user: string, input: AccountTransferInput) {
    await this.workspace(user, workspaceId, true);
    const { sourceAccountId, destinationAccountId, amountMinor, transferDate, note, key, command } =
      this.rules.transfer(input);
    const requestHash = this.host.fingerprint(command);
    const { transfer, replayed } = await this.store.transaction(async (client) => {
      await client.lockOperation(`${workspaceId}:${key}`);
      const previous = (await client.priorTransfer(workspaceId, key))[0];
      if (previous) {
        if (previous.request_hash !== requestHash)
          this.host.fail('A chave de operação já foi usada para outra transferência.', 409);
        return { transfer: previous.transfer, replayed: true };
      } else {
        const accounts = await client.lockAccounts(workspaceId, [sourceAccountId, destinationAccountId]);
        if (accounts.length !== 2) this.host.fail('Uma ou ambas as contas não foram encontradas neste workspace.', 404);
        const source = accounts.find((account) => account.id === sourceAccountId)!;
        const destination = accounts.find((account) => account.id === destinationAccountId)!;
        const row = (
          await client.insertTransfer(
            workspaceId,
            sourceAccountId,
            `${source.account_name} · ${source.bank_name}`,
            destinationAccountId,
            `${destination.account_name} · ${destination.bank_name}`,
            amountMinor,
            transferDate,
            note,
            key,
            requestHash,
            user,
          )
        )[0];
        if (!row) throw new Error('Account transfer insert returned no row.');
        return { transfer: row, replayed: false };
      }
    });
    if (!replayed) await this.host.audit(user, 'gastro_finance.account_transfer.created', transfer.id);
    return { transfer, replayed };
  }

  async createBankAccount(workspaceId: string, user: string, input: BankAccountInput) {
    await this.workspace(user, workspaceId, true);
    const { accountName, bankName, openingBalance, openingDate } = this.rules.bank(input);
    try {
      const row = await this.store.insertAccount(
        workspaceId,
        accountName,
        this.rules.categoryKey(accountName),
        bankName,
        openingBalance,
        openingDate,
        user,
      );
      if (!row) throw new Error('Bank account insert returned no row.');
      await this.host.audit(user, 'gastro_finance.bank_account.created', row.id);
      return row;
    } catch (error) {
      if (this.store.duplicate(error))
        this.host.fail('Já existe uma conta com esse nome e banco neste workspace.', 409);
      if (this.store.foreignKey(error)) this.host.fail('Workspace ou responsável pela conta inválido.', 400);
      throw error;
    }
  }

  async updateBankAccount(workspaceId: string, user: string, accountId: string, input: BankAccountInput) {
    await this.workspace(user, workspaceId, true);
    this.host.id(accountId);
    const { accountName, bankName, openingBalance, openingDate } = this.rules.bank(input);
    try {
      const row = await this.store.updateAccount(
        accountId,
        workspaceId,
        accountName,
        this.rules.categoryKey(accountName),
        bankName,
        openingBalance,
        openingDate,
        user,
      );
      if (!row) return this.host.fail('Conta bancária não encontrada neste workspace.', 404);
      await this.host.audit(user, 'gastro_finance.bank_account.updated', row.id);
      return row;
    } catch (error) {
      if (this.store.duplicate(error))
        this.host.fail('Já existe uma conta com esse nome e banco neste workspace.', 409);
      throw error;
    }
  }

  async deleteBankAccount(workspaceId: string, user: string, accountId: string) {
    await this.workspace(user, workspaceId, true);
    this.host.id(accountId);
    let row: { id: string } | null;
    try {
      row = await this.store.deleteAccount(accountId, workspaceId);
    } catch (error) {
      if (this.store.blockedDeletion(error))
        this.host.fail('A conta possui lançamentos ou transferências registradas e não pode ser removida.', 409);
      throw error;
    }
    if (!row) return this.host.fail('Conta bancária não encontrada neste workspace.', 404);
    await this.host.audit(user, 'gastro_finance.bank_account.deleted', row.id);
    return { id: row.id, deleted: true };
  }

  async paymentMethods(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.store.paymentMethods(workspaceId);
  }

  async createPaymentMethod(workspaceId: string, user: string, input: PaymentMethodInput) {
    await this.workspace(user, workspaceId, true);
    const { name, methodType } = this.rules.method(input);
    try {
      const row = await this.store.insertMethod(workspaceId, methodType, name, this.rules.categoryKey(name), user);
      if (!row) throw new Error('Payment method insert returned no row.');
      await this.host.audit(
        user,
        'gastro_finance.payment_method.created',
        JSON.stringify({ id: row.id, method_type: row.method_type }),
      );
      return row;
    } catch (error) {
      if (this.store.duplicate(error))
        this.host.fail('Já existe uma forma de pagamento com esse nome neste workspace.', 409);
      if (this.store.foreignKey(error))
        this.host.fail('Workspace ou responsável pela forma de pagamento inválido.', 400);
      throw error;
    }
  }

  async updatePaymentMethod(workspaceId: string, user: string, methodId: string, input: PaymentMethodUpdateInput) {
    await this.workspace(user, workspaceId, true);
    this.host.id(methodId);
    const { name, enabled } = this.rules.methodUpdate(input);
    try {
      const row = await this.store.updateMethod(
        methodId,
        workspaceId,
        name,
        name === null ? null : this.rules.categoryKey(name),
        enabled,
        user,
      );
      if (!row) return this.host.fail('Forma de pagamento não encontrada neste workspace.', 404);
      await this.host.audit(
        user,
        'gastro_finance.payment_method.updated',
        JSON.stringify({ id: row.id, method_type: row.method_type, enabled: row.enabled }),
      );
      return row;
    } catch (error) {
      if (this.store.duplicate(error))
        this.host.fail('Já existe uma forma de pagamento com esse nome neste workspace.', 409);
      throw error;
    }
  }

  async categories(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.store.categories(workspaceId);
  }

  async costCenters(workspaceId: string, user: string) {
    await this.workspace(user, workspaceId);
    return this.store.costCenters(workspaceId);
  }

  async createCostCenter(workspaceId: string, user: string, input: CostCenterInput) {
    await this.workspace(user, workspaceId, true);
    const { name } = this.rules.center(input);
    try {
      const row = await this.store.insertCenter(workspaceId, name, this.rules.categoryKey(name), user);
      if (!row) throw new Error('Cost center insert returned no row.');
      await this.host.audit(user, 'gastro_finance.cost_center.created', row.id);
      return row;
    } catch (error) {
      if (this.store.duplicate(error))
        this.host.fail('Já existe um centro de custo com esse nome neste workspace.', 409);
      if (this.store.foreignKey(error)) this.host.fail('Workspace ou responsável pelo centro de custo inválido.', 400);
      throw error;
    }
  }

  async updateCostCenter(workspaceId: string, user: string, centerId: string, input: CostCenterInput) {
    await this.workspace(user, workspaceId, true);
    this.host.id(centerId);
    const { name } = this.rules.center(input);
    try {
      const row = await this.store.updateCenter(centerId, workspaceId, name, this.rules.categoryKey(name), user);
      if (!row) return this.host.fail('Centro de custo não encontrado neste workspace.', 404);
      await this.host.audit(user, 'gastro_finance.cost_center.updated', row.id);
      return row;
    } catch (error) {
      if (this.store.duplicate(error))
        this.host.fail('Já existe um centro de custo com esse nome neste workspace.', 409);
      throw error;
    }
  }

  async deleteCostCenter(workspaceId: string, user: string, centerId: string) {
    await this.workspace(user, workspaceId, true);
    this.host.id(centerId);
    const row = await this.store.deleteCenter(centerId, workspaceId);
    if (!row) return this.host.fail('Centro de custo não encontrado neste workspace.', 404);
    await this.host.audit(user, 'gastro_finance.cost_center.deleted', row.id);
    return { id: row.id, deleted: true };
  }

  async createCategory(workspaceId: string, user: string, input: CategoryInput) {
    await this.workspace(user, workspaceId, true);
    const { name, normalizedName, parentId, direction } = this.rules.category(input);

    let row: FinanceCategory;
    try {
      row = await this.store.transaction(async (client) => {
        if ((await client.lockCategoryName(workspaceId, direction, normalizedName))[0]) {
          this.host.fail('Já existe uma categoria com esse nome neste tipo.', 409);
        }
        if (parentId && !(await client.parentCategory(parentId, workspaceId, direction))[0]) {
          this.host.fail('A categoria mãe precisa ser do mesmo workspace e tipo.', 400);
        }
        return (await client.insertCategory(workspaceId, direction, name, normalizedName, parentId, user))[0];
      });
    } catch (error) {
      if (this.store.duplicate(error)) this.host.fail('Já existe uma categoria com esse nome neste tipo.', 409);
      if (this.store.foreignKey(error)) this.host.fail('Workspace ou responsável pela categoria inválido.', 400);
      throw error;
    }
    await this.host.audit(
      user,
      'gastro_finance.category.created',
      JSON.stringify({ id: row.id, direction: row.direction, parent_id: row.parent_id }),
    );
    return row;
  }

  async updateCategory(workspaceId: string, user: string, categoryId: string, input: CategoryUpdateInput) {
    await this.workspace(user, workspaceId, true);
    this.host.id(categoryId);
    const { rawName } = this.rules.categoryUpdate(input);
    let row: FinanceCategory | null;
    try {
      row = await this.store.updateCategory(
        categoryId,
        workspaceId,
        rawName.trim(),
        this.rules.categoryKey(rawName.trim()),
        user,
      );
    } catch (error) {
      if (this.store.duplicate(error)) this.host.fail('Já existe uma categoria com esse nome neste tipo.', 409);
      throw error;
    }
    if (!row) return this.host.fail('Categoria financeira não encontrada neste workspace.', 404);
    await this.host.audit(
      user,
      'gastro_finance.category.updated',
      JSON.stringify({ id: row.id, direction: row.direction }),
    );
    return row;
  }

  async deleteCategory(workspaceId: string, user: string, categoryId: string) {
    await this.workspace(user, workspaceId, true);
    this.host.id(categoryId);
    let row: { id: string; direction: EntryDirection } | null;
    try {
      row = await this.store.deleteCategory(categoryId, workspaceId);
    } catch (error) {
      if (this.store.blockedDeletion(error))
        this.host.fail('A categoria possui subcategorias ou lançamentos vinculados e não pode ser removida.', 409);
      throw error;
    }
    if (!row) return this.host.fail('Categoria financeira não encontrada neste workspace.', 404);
    await this.host.audit(
      user,
      'gastro_finance.category.deleted',
      JSON.stringify({ id: row.id, direction: row.direction }),
    );
    return { id: row.id, deleted: true };
  }

  async entries(workspaceId: string, user: string, direction = 'all', status = 'all', limit = 200) {
    await this.workspace(user, workspaceId);
    if (
      !['all', 'receivable', 'payable'].includes(direction) ||
      !['all', 'open', 'partial', 'settled', 'void'].includes(status) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 500
    )
      this.host.fail('Filtro financeiro inválido.');
    return this.store.entries(workspaceId, direction, status, limit);
  }

  async movements(workspaceId: string, user: string, limit = 200) {
    await this.workspace(user, workspaceId);
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) this.host.fail('Limite de histórico inválido.');
    return this.store.movements(workspaceId, limit);
  }

  private async entry(client: FinanceTransaction, workspaceId: string, entryId: string) {
    const row = await client.entry(workspaceId, entryId);
    if (!row[0]) this.host.fail('Lançamento não encontrado neste workspace.', 404);
    return row[0];
  }

  async createEntry(workspaceId: string, user: string, input: EntryInput) {
    await this.workspace(user, workspaceId, true);
    const { customCategoryId, bankAccountId, amountMinor, dueOn, key, command, direction, category } =
      this.rules.entry(input);
    const requestHash = this.host.fingerprint(command);
    const { row, replayed } = await this.store.transaction(async (client) => {
      await client.lockOperation(`${workspaceId}:${key}`);
      const previous = (await client.priorEntry(workspaceId, key))[0];
      if (previous) {
        if (previous.request_hash !== requestHash)
          this.host.fail('A chave de operação já foi usada para outro lançamento.', 409);
        return { row: await this.entry(client, workspaceId, previous.id), replayed: true };
      } else {
        let categoryLabel: string | null = null;
        if (customCategoryId) {
          const configured = (await client.configuredCategory(customCategoryId, workspaceId, direction))[0];
          if (!configured)
            this.host.fail('A categoria configurável não está disponível para este tipo neste workspace.', 409);
          categoryLabel = configured.name;
        }
        let bankAccountLabel: string | null = null;
        if (bankAccountId) {
          const account = (await client.configuredAccount(bankAccountId, workspaceId))[0];
          if (!account) this.host.fail('A conta bancária não está disponível neste workspace.', 404);
          bankAccountLabel = `${account.bank_name} · ${account.account_name}`;
        }
        const inserted = (
          await client.insertEntry(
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
          )
        )[0];
        return { row: await this.entry(client, workspaceId, inserted.id), replayed: false };
      }
    });
    if (!replayed) await this.host.audit(user, 'gastro_finance.entry.created', row.id);
    return { ...row, replayed };
  }

  async settle(workspaceId: string, user: string, entryId: string, input: SettlementInput) {
    await this.workspace(user, workspaceId, true);
    this.host.id(entryId);
    const { amountMinor, key, customMethodId, command } = this.rules.settlement(input, entryId);
    const requestHash = this.host.fingerprint(command);
    const { movementId, entryRow, replayed } = await this.store.transaction(async (client) => {
      let movementId: string;
      await client.lockOperation(`${workspaceId}:${key}`);
      const previous = (await client.priorSettlement(workspaceId, key))[0];
      if (previous) {
        if (previous.request_hash !== requestHash)
          this.host.fail('A chave de operação já foi usada para outro movimento.', 409);
        if (previous.entry_id !== entryId) this.host.fail('A chave de operação pertence a outro lançamento.', 409);
        movementId = previous.id;
      } else {
        let method = input.method as SettlementMethod;
        let methodLabel: string | null = null;
        if (customMethodId) {
          const configured = (await client.enabledMethod(customMethodId, workspaceId))[0];
          if (!configured)
            this.host.fail('A forma de pagamento personalizada está desativada ou indisponível neste workspace.', 409);
          method = configured.method_type;
          methodLabel = configured.display_name;
        }
        const locked = (await client.lockEntry(entryId, workspaceId))[0];
        if (!locked) this.host.fail('Lançamento não encontrado neste workspace.', 404);
        this.rules.checkOpen(locked.status);
        const balance = await client.balance(entryId);
        this.rules.checkBalance(amountMinor, balance[0]?.balance_minor ?? '0');
        movementId = (
          await client.insertSettlement(
            workspaceId,
            entryId,
            amountMinor,
            method,
            customMethodId,
            methodLabel,
            key,
            requestHash,
            user,
          )
        )[0].id;
      }
      return { movementId, entryRow: await this.entry(client, workspaceId, entryId), replayed: Boolean(previous) };
    });
    if (!replayed) await this.host.audit(user, 'gastro_finance.settlement.created', movementId);
    return { entry: entryRow, movement_id: movementId, replayed };
  }

  async reverse(workspaceId: string, user: string, movementId: string, input: ReversalInput) {
    await this.workspace(user, workspaceId, true);
    this.host.id(movementId);
    const { key, reason } = this.rules.reversal(input);
    const command = { movement_id: movementId, reason: reason },
      requestHash = this.host.fingerprint(command);
    const { reversalId, replayed } = await this.store.transaction(async (client) => {
      await client.lockOperation(`${workspaceId}:${key}`);
      const previous = (await client.priorReversal(workspaceId, key))[0];
      if (previous) {
        if (previous.request_hash !== requestHash || previous.reverses_id !== movementId)
          this.host.fail('A chave de operação já foi usada para outro movimento.', 409);
        return { reversalId: previous.id, replayed: true };
      } else {
        const original = (await client.originalMovement(movementId, workspaceId))[0];
        if (!original || original.movement_type !== 'settlement')
          this.host.fail('Liquidação não encontrada neste workspace.', 404);
        await client.lockOriginalEntry(original.entry_id, workspaceId);
        if (await client.reversal(movementId).then((result) => result[0]))
          this.host.fail('Esta liquidação já foi estornada.', 409);
        const reversalId = (
          await client.insertReversal(
            workspaceId,
            original.entry_id,
            original.amount_minor,
            original.method,
            original.custom_method_id,
            original.method_label,
            key,
            requestHash,
            movementId,
            reason,
            user,
          )
        )[0].id;
        return { reversalId, replayed: false };
      }
    });
    if (!replayed) await this.host.audit(user, 'gastro_finance.settlement.reversed', reversalId);
    return { id: reversalId, replayed };
  }

  async voidEntry(workspaceId: string, user: string, entryId: string) {
    await this.workspace(user, workspaceId, true);
    this.host.id(entryId);

    await this.store.transaction(async (client) => {
      const entry = (await client.lockForVoid(entryId, workspaceId))[0];
      if (!entry) this.host.fail('Lançamento não encontrado neste workspace.', 404);
      if (entry.status !== 'open') this.host.fail('Somente lançamentos abertos podem ser anulados.', 409);
      if ((await client.firstMovement(entryId)).length)
        this.host.fail('Lançamentos com histórico financeiro não podem ser anulados.', 409);
      await client.voidEntry(entryId, workspaceId);
    });
    await this.host.audit(user, 'gastro_finance.entry.voided', entryId);
    return { id: entryId, status: 'void' };
  }
}
