import { signedTransactionAmount, toMinorUnits } from '../plugins/finance-engine';
export const PROVIDER = 'pluggy-meupluggy';
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));
export const cleanText = (value: unknown, max = 180) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
export type NormalizedTransaction = {
  id: string;
  accountId: string;
  itemId: string;
  date: string;
  description: string;
  amountMinor: string;
  currency: string;
  direction: 'income' | 'expense' | 'unknown';
  category: string | null;
  pending: boolean;
  source: 'pluggy';
  transfer: boolean;
  cashflowExcluded: boolean;
  classificationStatus: 'unclassified' | 'classified';
  categoryId: string | null;
};
export function safeAccount(value: Record<string, unknown>) {
  const id = cleanText(value.id, 100),
    currency = cleanText(value.currencyCode, 3).toUpperCase() || 'BRL';
  const balance = value.balance === undefined || value.balance === null ? null : toMinorUnits(value.balance);
  const credit = object(value.creditData) ? value.creditData : {};
  return {
    id,
    name: cleanText(value.name, 180) || 'Conta',
    type: cleanText(value.type, 60),
    subtype: cleanText(value.subtype, 60),
    currency,
    balanceMinor: balance,
    updatedAt: cleanText(value.updatedAt, 50) || null,
    institution:
      cleanText(object(value.institution) ? value.institution.name : value.institution, 140) || 'Instituição',
    creditCard:
      value.type === 'CREDIT'
        ? {
            brand: cleanText(credit.brand, 50) || null,
            limitMinor: credit.creditLimit == null ? null : toMinorUnits(credit.creditLimit),
            availableLimitMinor: credit.availableCreditLimit == null ? null : toMinorUnits(credit.availableCreditLimit),
            minimumPaymentMinor: credit.minimumPayment == null ? null : toMinorUnits(credit.minimumPayment),
            closingDate: cleanText(credit.balanceCloseDate, 50) || null,
            dueDate: cleanText(credit.balanceDueDate, 50) || null,
            status: cleanText(credit.status, 30) || null,
          }
        : null,
  };
}
export function safeTransaction(
  value: Record<string, unknown>,
  accountId: string,
  itemId: string,
): NormalizedTransaction {
  const id = cleanText(value.id, 100),
    currency = cleanText(value.currencyCode, 3).toUpperCase() || 'BRL';
  const amount = signedTransactionAmount(value.amount, value.type);
  const date = cleanText(value.date, 50);
  if (!id || !/^\d{4}-\d\d-\d\d/.test(date)) throw new Error('INVALID_TRANSACTION');
  return {
    id,
    accountId,
    itemId,
    date,
    description: cleanText(value.description, 300) || 'Movimentação',
    amountMinor: amount.amountMinor,
    currency,
    direction: amount.direction,
    category: cleanText(value.category, 100) || null,
    pending: value.status === 'PENDING',
    source: 'pluggy',
    transfer: value.type === 'TRANSFER' || value.type === 'INTERNAL_TRANSFER',
    cashflowExcluded: cleanText(value.operationType, 60).toUpperCase() === 'PAGAMENTO_FATURA',
    classificationStatus: 'unclassified',
    categoryId: null,
  };
}
export function itemStatus(value: unknown): string {
  const status = cleanText(value, 30).toUpperCase();
  if (status === 'LOGIN_ERROR') return 'login_error';
  if (status === 'UPDATED') return 'updated';
  if (status === 'PARTIAL_SUCCESS') return 'partial_success';
  if (status === 'DELETED') return 'deleted';
  return status === 'ERROR' ? 'error' : 'pending';
}

// Maintain an inclusive one-day window for each item, currency and opposite amount.
// Count by account so the same account can never match itself.
type Transfer = Pick<
  NormalizedTransaction,
  'id' | 'itemId' | 'currency' | 'amountMinor' | 'description' | 'accountId' | 'date'
>;
export function matchedTransfers(transactions: Transfer[]) {
  type Point = { tx: Transfer; time: number; marked: boolean; amount: bigint };
  const groups = new Map<string, Point[]>(),
    matches = new Set<string>();
  for (const tx of transactions) {
    const time = Date.parse(tx.date);
    if (!Number.isFinite(time)) continue;
    const amount = BigInt(tx.amountMinor),
      key = JSON.stringify([tx.itemId, tx.currency, String(amount < 0n ? -amount : amount)]);
    const group = groups.get(key) ?? [];
    group.push({ tx, time, amount, marked: /\b(pix|ted|doc|transfer|transferencia|transf)\b/i.test(tx.description) });
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => a.time - b.time);
    const counts = new Map<
      bigint,
      { all: number; marked: number; accounts: Map<string, { all: number; marked: number }> }
    >();
    function update({ tx, amount, marked }: Point, delta: number) {
      const bucket = counts.get(amount) ?? {
        all: 0,
        marked: 0,
        accounts: new Map<string, { all: number; marked: number }>(),
      };
      const account = bucket.accounts.get(tx.accountId) ?? { all: 0, marked: 0 };
      for (const entry of [bucket, account]) {
        entry.all += delta;
        if (marked) entry.marked += delta;
      }
      bucket.accounts.set(tx.accountId, account);
      counts.set(amount, bucket);
    }
    let left = 0,
      right = 0;
    for (const point of group) {
      while (right < group.length && group[right].time <= point.time + 86400000) update(group[right++], 1);
      while (group[left].time < point.time - 86400000) update(group[left++], -1);
      const bucket = counts.get(-point.amount),
        field = point.marked ? 'all' : 'marked';
      if (bucket && bucket[field] > (bucket.accounts.get(point.tx.accountId)?.[field] ?? 0))
        matches.add(point.tx.itemId + ':' + point.tx.id);
    }
  }
  return matches;
}
