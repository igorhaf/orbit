export interface FinanceProviderClient {
  testCredentials(): Promise<{ authenticated: boolean; expiresAt: string; production: boolean }>;
  getItem(itemId: string): Promise<Record<string, unknown>>;
  getAccounts(itemId: string): Promise<Array<Record<string, unknown>>>;
  getTransactions(accountId: string, dateFrom?: string): Promise<Array<Record<string, unknown>>>;
  getBills(accountId: string): Promise<Array<Record<string, unknown>>>;
  getInvestments(itemId: string): Promise<Array<Record<string, unknown>>>;
}
