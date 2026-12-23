const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxAmountMinor = 99_999_999_999_999;
const categories = ['service', 'supplies', 'facility', 'staff', 'utilities', 'other'] as const;
const paymentMethodTypes = [
  'boleto',
  'credit_card',
  'debit_card',
  'cash',
  'check',
  'bank_transfer',
  'pix',
  'picpay',
] as const;
const methods = [...paymentMethodTypes, 'card', 'other'] as const;
const bankNames = [
  'Não é Conta Corrente (Ex: Caixinha)',
  'Banco do Brasil',
  'Bradesco',
  'Itaú',
  'Santander',
  'Banco de Brasília',
  'Banco do Nordeste',
  'Banco Real',
  'Banco Safra',
  'Bancoob',
  'Banestes',
  'BankBoston',
  'Banpara',
  'Banrisul',
  'BCN',
  'Caixa Econômica',
  'Citibank',
  'Credisan',
  'HSBC',
  'Mercantil do Brasil',
  'Nossa Caixa',
  'Sicoob',
  'Sicredi',
  'Sudameris',
  'Unibanco',
  'Viacredi',
  'Outro Banco',
] as const;
const reversalReasons = ['duplicate', 'entered_in_error', 'refund', 'other'] as const;
export type EntryDirection = 'receivable' | 'payable';
export type EntryCategory = (typeof categories)[number];
export type SettlementMethod = (typeof methods)[number];
export type PaymentMethodType = (typeof paymentMethodTypes)[number];
export type BankName = (typeof bankNames)[number];
export type ReversalReason = (typeof reversalReasons)[number];
export type EntryInput = {
  direction?: unknown;
  category?: unknown;
  category_id?: unknown;
  bank_account_id?: unknown;
  amount_minor?: unknown;
  due_on?: unknown;
  operation_key?: unknown;
};
export type CategoryInput = { direction?: unknown; name?: unknown; parent_id?: unknown };
export type CategoryUpdateInput = { name?: unknown };
export type CostCenterInput = { name?: unknown };
export type PaymentMethodInput = { method_type?: unknown; display_name?: unknown };
export type PaymentMethodUpdateInput = { display_name?: unknown; enabled?: unknown };
export type BankAccountInput = {
  account_name?: unknown;
  bank_name?: unknown;
  opening_balance_minor?: unknown;
  opening_balance_date?: unknown;
};
export type AccountTransferInput = {
  source_account_id?: unknown;
  destination_account_id?: unknown;
  amount_minor?: unknown;
  transfer_date?: unknown;
  note?: unknown;
  operation_key?: unknown;
};
export type FinanceCategory = {
  id: string;
  workspace_id: string;
  direction: EntryDirection;
  name: string;
  parent_id: string | null;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
};
export type FinanceCostCenter = {
  id: string;
  workspace_id: string;
  name: string;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
};
export type FinancePaymentMethod = {
  id: string;
  workspace_id: string;
  method_type: PaymentMethodType;
  display_name: string;
  enabled: boolean;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
};
export type FinanceBankAccount = {
  id: string;
  workspace_id: string;
  account_name: string;
  bank_name: BankName;
  opening_balance_minor: string;
  opening_balance_date: string | null;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
};
export type FinanceAccountTransfer = {
  id: string;
  workspace_id: string;
  source_account_id: string;
  source_account_label: string;
  destination_account_id: string;
  destination_account_label: string;
  amount_minor: string;
  transfer_date: string;
  note: string;
  created_by: string;
  created_at: Date;
};
export type SettlementInput = {
  amount_minor?: unknown;
  method?: unknown;
  payment_method_id?: unknown;
  operation_key?: unknown;
};
export type ReversalInput = { reason?: unknown; operation_key?: unknown };
export type EntryRow = {
  id: string;
  workspace_id: string;
  direction: EntryDirection;
  category: string;
  amount_minor: string;
  settled_minor: string;
  balance_minor: string;
  currency: 'BRL';
  due_on: string | null;
  bank_account_id: string | null;
  bank_account_label: string | null;
  status: 'open' | 'partial' | 'settled' | 'void';
  created_by: string;
  created_at: string;
};
export type FinanceSummaryRow = {
  direction: EntryDirection;
  entry_count: string;
  void_count: string;
  recorded_minor: string;
  settled_minor: string;
  outstanding_minor: string;
};
const categoryKey = (name: string) => name.normalize('NFKC').toLocaleLowerCase('pt-BR');

export function financePolicy(fail: (message: string, status?: number) => never, id: (value: unknown) => string) {
  const validDate = (value: unknown) => {
    if (value === undefined || value === null || value === '') return null;
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) ||
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
    )
      return fail('Data de vencimento inválida.');
    return value;
  };
  const operationKey = (value: unknown) => {
    if (typeof value !== 'string' || !uuid.test(value)) return fail('Chave de operação inválida.');
    return value;
  };
  const amount = (value: unknown) => {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > maxAmountMinor)
      return fail('O valor deve ser um inteiro positivo em centavos dentro do limite permitido.');
    return value;
  };
  const nonnegativeAmount = (value: unknown) => {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > maxAmountMinor)
      return fail('O saldo inicial deve ser um inteiro não negativo em centavos dentro do limite permitido.');
    return value;
  };

  return {
    categoryKey,
    bank(input: BankAccountInput) {
      const rawName =
        typeof input.account_name === 'string' ? input.account_name : fail('Informe um nome para a conta.');
      const accountName = rawName.trim();
      if (!accountName || accountName.length > 80) fail('Informe um nome de conta com até 80 caracteres.');
      if (typeof input.bank_name !== 'string' || !bankNames.includes(input.bank_name as BankName))
        fail('Selecione um banco ou tipo de conta válido.');
      const openingBalance = nonnegativeAmount(input.opening_balance_minor ?? 0);
      const openingDate = validDate(input.opening_balance_date);
      return { accountName, bankName: input.bank_name as BankName, openingBalance, openingDate };
    },
    method(input: PaymentMethodInput) {
      if (typeof input.method_type !== 'string' || !paymentMethodTypes.includes(input.method_type as PaymentMethodType))
        fail('Tipo de forma de pagamento inválido.');
      const rawName =
        typeof input.display_name === 'string' ? input.display_name : fail('Informe um nome de exibição.');
      const name = rawName.trim();
      if (name.length < 1 || name.length > 80) fail('Informe um nome de exibição com até 80 caracteres.');
      return { name, methodType: input.method_type as PaymentMethodType };
    },
    methodUpdate(input: PaymentMethodUpdateInput) {
      if (input.enabled !== undefined && typeof input.enabled !== 'boolean')
        fail('Estado da forma de pagamento inválido.');
      if (input.display_name === undefined && input.enabled === undefined)
        fail('Informe o nome ou o estado da forma de pagamento.');
      let name: string | null = null;
      if (input.display_name !== undefined) {
        const rawName =
          typeof input.display_name === 'string' ? input.display_name : fail('Informe um nome de exibição.');
        name = rawName.trim();
        if (name.length < 1 || name.length > 80) fail('Informe um nome de exibição com até 80 caracteres.');
      }
      return { name, enabled: (input.enabled ?? null) as boolean | null };
    },
    center(input: CostCenterInput) {
      const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
      const name = rawName.trim();
      if (name.length < 1 || name.length > 80) fail('Informe um nome de até 80 caracteres.');
      return { name };
    },
    category(input: CategoryInput) {
      if (input.direction !== 'receivable' && input.direction !== 'payable') fail('Tipo de categoria inválido.');
      const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
      if (rawName.trim().length < 1 || rawName.trim().length > 80) fail('Informe um nome de até 80 caracteres.');
      const name = rawName.trim(),
        normalizedName = categoryKey(name),
        parentId =
          input.parent_id === undefined || input.parent_id === null || input.parent_id === ''
            ? null
            : id(input.parent_id);
      return { name, normalizedName, parentId, direction: input.direction as EntryDirection };
    },
    categoryUpdate(input: CategoryUpdateInput) {
      const rawName = typeof input.name === 'string' ? input.name : fail('Informe um nome de até 80 caracteres.');
      if (rawName.trim().length < 1 || rawName.trim().length > 80) fail('Informe um nome de até 80 caracteres.');
      return { rawName };
    },
    transfer(input: AccountTransferInput) {
      const sourceAccountId = id(input.source_account_id),
        destinationAccountId = id(input.destination_account_id);
      if (sourceAccountId === destinationAccountId) fail('Escolha contas de origem e destino diferentes.');
      const amountMinor = amount(input.amount_minor),
        transferDate = validDate(input.transfer_date);
      if (!transferDate) fail('Informe a data da transferência.');
      const rawNote =
        input.note === undefined || input.note === null
          ? ''
          : typeof input.note === 'string'
            ? input.note
            : fail('Observação inválida.');
      const note = rawNote.trim();
      if (note.length > 240) fail('A observação deve ter até 240 caracteres.');
      const key = operationKey(input.operation_key);
      const command = {
        source_account_id: sourceAccountId,
        destination_account_id: destinationAccountId,
        amount_minor: amountMinor,
        transfer_date: transferDate,
        note,
      };
      return { sourceAccountId, destinationAccountId, amountMinor, transferDate, note, key, command };
    },
    entry(input: EntryInput) {
      if (input.direction !== 'receivable' && input.direction !== 'payable') fail('Tipo de lançamento inválido.');
      const customCategoryId =
        input.category_id === undefined || input.category_id === null || input.category_id === ''
          ? null
          : id(input.category_id);
      if (customCategoryId && input.category !== undefined && input.category !== null && input.category !== '')
        fail('Informe a categoria padrão ou a categoria configurável, não ambas.');
      if (
        !customCategoryId &&
        (typeof input.category !== 'string' || !categories.includes(input.category as EntryCategory))
      )
        fail('Categoria financeira inválida.');
      const bankAccountId =
        input.bank_account_id === undefined || input.bank_account_id === null || input.bank_account_id === ''
          ? null
          : id(input.bank_account_id);
      const amountMinor = amount(input.amount_minor),
        dueOn = validDate(input.due_on),
        key = operationKey(input.operation_key);
      const command = {
        direction: input.direction,
        category: customCategoryId ? 'custom' : input.category,
        category_id: customCategoryId,
        bank_account_id: bankAccountId,
        amount_minor: amountMinor,
        due_on: dueOn,
      };
      return {
        customCategoryId,
        bankAccountId,
        amountMinor,
        dueOn,
        key,
        command,
        direction: input.direction as EntryDirection,
        category: command.category as EntryCategory | 'custom',
      };
    },
    settlement(input: SettlementInput, entryId: string) {
      const amountMinor = amount(input.amount_minor),
        key = operationKey(input.operation_key);
      const customMethodId =
        input.payment_method_id === undefined || input.payment_method_id === null || input.payment_method_id === ''
          ? null
          : id(input.payment_method_id);
      if (customMethodId && input.method !== undefined && input.method !== null && input.method !== '')
        fail('Informe uma forma padrão ou uma forma personalizada, não ambas.');
      if (!customMethodId && (typeof input.method !== 'string' || !methods.includes(input.method as SettlementMethod)))
        fail('Forma de liquidação inválida.');
      const command = customMethodId
        ? { entry_id: entryId, amount_minor: amountMinor, payment_method_id: customMethodId }
        : { entry_id: entryId, amount_minor: amountMinor, method: input.method };
      return { amountMinor, key, customMethodId, command };
    },
    reversal(input: ReversalInput) {
      const key = operationKey(input.operation_key);
      if (typeof input.reason !== 'string' || !reversalReasons.includes(input.reason as ReversalReason))
        fail('Motivo de estorno inválido.');
      return { key, reason: input.reason as ReversalReason };
    },

    checkOpen(status: string) {
      if (status !== 'open') fail('O lançamento está anulado e não aceita liquidações.', 409);
    },
    checkBalance(amountMinor: number, balanceMinor: string) {
      if (amountMinor > Number(balanceMinor)) fail('O valor excede o saldo em aberto.', 409);
    },
  };
}
