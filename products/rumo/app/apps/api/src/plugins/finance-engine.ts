export type MoneyDirection = "income" | "expense" | "unknown";

/** Converts a decimal currency amount to integer minor units without floating-point arithmetic. */
export function toMinorUnits(value: unknown, scale = 2): string {
  const raw = stringValue(value);
  if (!raw || !Number.isInteger(scale) || scale < 0 || scale > 6) throw new Error("Invalid monetary amount.");
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match || (match[3]?.length ?? 0) > 12) throw new Error("Invalid monetary amount.");
  const negative = match[1] === "-";
  const whole = BigInt(match[2]);
  const fraction = match[3] || "";
  const factor = 10n ** BigInt(scale);
  const padded = (fraction + "0".repeat(scale + 1)).slice(0, scale + 1);
  let minor = whole * factor + BigInt(padded.slice(0, scale) || "0");
  if (padded[scale] && padded[scale] >= "5") minor += 1n;
  return (negative && minor !== 0n ? -minor : minor).toString();
}

function stringValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return value.toString();
  return "";
}

export function formatMinorUnits(minorUnits: string, scale = 2): string {
  if (!/^-?\d+$/.test(minorUnits) || !Number.isInteger(scale) || scale < 0 || scale > 6) throw new Error("Invalid minor-unit amount.");
  const amount = BigInt(minorUnits);
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  if (scale === 0) return (negative ? "-" : "") + absolute;
  const digits = absolute.toString().padStart(scale + 1, "0");
  return (negative ? "-" : "") + digits.slice(0, -scale) + "." + digits.slice(-scale);
}

export function signedTransactionAmount(amount: unknown, type: unknown, scale = 2): { amountMinor: string; direction: MoneyDirection } {
  const unsigned = BigInt(toMinorUnits(amount, scale));
  const normalizedType = typeof type === "string" ? type.toUpperCase() : "";
  const direction: MoneyDirection = normalizedType === "DEBIT" ? "expense" : normalizedType === "CREDIT" ? "income" : "unknown";
  const absolute = unsigned < 0n ? -unsigned : unsigned;
  const signed = direction === "expense" ? -absolute : direction === "income" ? absolute : unsigned;
  return { amountMinor: signed.toString(), direction };
}

export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).sort().map(key => JSON.stringify(key) + ":" + stableJson(object[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

export function detectRecurringTransactions<T extends { date: string; description: string; amountMinor: string; currency: string }>(transactions: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const transaction of transactions) {
    const description = transaction.description.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\d+/g, " ").replace(/[^a-z]+/g, " ").trim().replace(/\s+/g, " ").slice(0, 80);
    if (description.length < 3 || transaction.amountMinor === "0") continue;
    const key = description + "|" + transaction.amountMinor + "|" + transaction.currency;
    groups.set(key, [...(groups.get(key) || []), transaction]);
  }
  return [...groups.values()].flatMap(items => {
    const ordered = [...items].sort((a, b) => a.date.localeCompare(b.date));
    if (ordered.length < 3) return [];
    const gaps = ordered.slice(1).map((item, index) => Math.round((Date.parse(item.date) - Date.parse(ordered[index].date)) / 86400000));
    const average = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
    const frequency = average >= 25 && average <= 35 ? "monthly" : average >= 6 && average <= 8 ? "weekly" : average >= 360 && average <= 370 ? "yearly" : null;
    if (!frequency || gaps.some(gap => Math.abs(gap - average) > (frequency === "monthly" ? 5 : 2))) return [];
    const last = ordered.at(-1)!;
    const next = new Date(last.date.slice(0, 10) + "T12:00:00.000Z");
    next.setUTCDate(next.getUTCDate() + Math.round(average));
    return [{ key: last.description + "|" + last.amountMinor + "|" + last.currency, description: last.description, amountMinor: last.amountMinor, currency: last.currency, frequency, lastDate: last.date, nextDate: next.toISOString() }];
  });
}
