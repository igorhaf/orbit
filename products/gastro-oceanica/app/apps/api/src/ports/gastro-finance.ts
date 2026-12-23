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
export interface FinanceHost {
  id(value: unknown): string;
  fail(message: string, status?: number): never;
  fingerprint(value: Record<string, unknown>): string;
  enabled(): boolean;
  require(user: string, permission: string, scope: 'workspace', workspaceId: string): Promise<unknown>;
  audit(user: string, action: string, detail: string): Promise<unknown>;
}
export interface FinanceStore {
  transaction<T>(run: (tx: FinanceTransaction) => Promise<T>): Promise<T>;
  blockedDeletion(error: unknown): boolean;
  duplicate(error: unknown): boolean;
  foreignKey(error: unknown): boolean;
  activeWorkspace(workspaceId: string): Promise<Record<string, unknown> | null>;
  bankAccounts(workspaceId: string): Promise<FinanceBankAccount[]>;
  transfers(workspaceId: string, limit: number): Promise<FinanceAccountTransfer[]>;
  summary(workspaceId: string): Promise<FinanceSummaryRow[]>;
  insertAccount(
    workspaceId: string,
    accountName: string,
    normalizedName: string,
    bankName: BankName,
    openingBalance: number,
    openingDate: string | null,
    user: string,
  ): Promise<FinanceBankAccount | null>;
  updateAccount(
    accountId: string,
    workspaceId: string,
    accountName: string,
    normalizedName: string,
    bankName: BankName,
    openingBalance: number,
    openingDate: string | null,
    user: string,
  ): Promise<FinanceBankAccount | null>;
  deleteAccount(accountId: string, workspaceId: string): Promise<{ id: string } | null>;
  paymentMethods(workspaceId: string): Promise<FinancePaymentMethod[]>;
  insertMethod(
    workspaceId: string,
    methodType: PaymentMethodType,
    name: string,
    normalizedName: string,
    user: string,
  ): Promise<FinancePaymentMethod | null>;
  updateMethod(
    methodId: string,
    workspaceId: string,
    name: string | null,
    normalizedName: string | null,
    enabled: boolean | null,
    user: string,
  ): Promise<FinancePaymentMethod | null>;
  categories(workspaceId: string): Promise<FinanceCategory[]>;
  costCenters(workspaceId: string): Promise<FinanceCostCenter[]>;
  insertCenter(
    workspaceId: string,
    name: string,
    normalizedName: string,
    user: string,
  ): Promise<FinanceCostCenter | null>;
  updateCenter(
    centerId: string,
    workspaceId: string,
    name: string,
    normalizedName: string,
    user: string,
  ): Promise<FinanceCostCenter | null>;
  deleteCenter(centerId: string, workspaceId: string): Promise<{ id: string } | null>;
  updateCategory(
    categoryId: string,
    workspaceId: string,
    name: string,
    normalizedName: string,
    user: string,
  ): Promise<FinanceCategory | null>;
  deleteCategory(categoryId: string, workspaceId: string): Promise<{ id: string; direction: EntryDirection } | null>;
  entries(workspaceId: string, direction: string, status: string, limit: number): Promise<EntryRow[]>;
  movements(workspaceId: string, limit: number): Promise<Record<string, unknown>[]>;
}
export interface FinanceTransaction {
  lockOperation(operation: string): Promise<Record<string, unknown>[]>;
  priorTransfer(
    workspaceId: string,
    key: string,
  ): Promise<{ transfer: FinanceAccountTransfer; request_hash: string }[]>;
  lockAccounts(
    workspaceId: string,
    accountIds: string[],
  ): Promise<{ id: string; account_name: string; bank_name: string }[]>;
  insertTransfer(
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
  ): Promise<FinanceAccountTransfer[]>;
  lockCategoryName(
    workspaceId: string,
    direction: EntryDirection,
    normalizedName: string,
  ): Promise<Record<string, unknown>[]>;
  parentCategory(parentId: string, workspaceId: string, direction: EntryDirection): Promise<Record<string, unknown>[]>;
  insertCategory(
    workspaceId: string,
    direction: EntryDirection,
    name: string,
    normalizedName: string,
    parentId: string | null,
    user: string,
  ): Promise<FinanceCategory[]>;
  entry(workspaceId: string, entryId: string): Promise<EntryRow[]>;
  priorEntry(workspaceId: string, key: string): Promise<{ id: string; request_hash: string }[]>;
  configuredCategory(
    customCategoryId: string,
    workspaceId: string,
    direction: EntryDirection,
  ): Promise<{ id: string; name: string }[]>;
  configuredAccount(
    bankAccountId: string,
    workspaceId: string,
  ): Promise<{ bank_name: BankName; account_name: string }[]>;
  insertEntry(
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
  ): Promise<{ id: string }[]>;
  priorSettlement(workspaceId: string, key: string): Promise<{ id: string; entry_id: string; request_hash: string }[]>;
  enabledMethod(
    customMethodId: string,
    workspaceId: string,
  ): Promise<{ method_type: PaymentMethodType; display_name: string }[]>;
  lockEntry(
    entryId: string,
    workspaceId: string,
  ): Promise<{ id: string; workspace_id: string; status: string; amount_minor: string }[]>;
  balance(entryId: string): Promise<{ balance_minor: string }[]>;
  insertSettlement(
    workspaceId: string,
    entryId: string,
    amountMinor: number,
    method: string,
    customMethodId: string | null,
    methodLabel: string | null,
    key: string,
    requestHash: string,
    user: string,
  ): Promise<{ id: string }[]>;
  priorReversal(
    workspaceId: string,
    key: string,
  ): Promise<{ id: string; reverses_id: string | null; request_hash: string }[]>;
  originalMovement(
    movementId: string,
    workspaceId: string,
  ): Promise<
    {
      id: string;
      entry_id: string;
      amount_minor: string;
      method: SettlementMethod;
      custom_method_id: string | null;
      method_label: string | null;
      movement_type: string;
    }[]
  >;
  lockOriginalEntry(entryId: string, workspaceId: string): Promise<Record<string, unknown>[]>;
  reversal(movementId: string): Promise<Record<string, unknown>[]>;
  insertReversal(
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
  ): Promise<{ id: string }[]>;
  lockForVoid(entryId: string, workspaceId: string): Promise<{ id: string; status: string }[]>;
  firstMovement(entryId: string): Promise<Record<string, unknown>[]>;
  voidEntry(entryId: string, workspaceId: string): Promise<Record<string, unknown>[]>;
}
