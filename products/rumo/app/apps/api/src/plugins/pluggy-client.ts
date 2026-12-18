import type { FinanceProviderClient } from "./finance-provider.contract";

const PRODUCTION_API = "https://api.pluggy.ai";
const API_KEY_LIFETIME_MS = 2 * 60 * 60 * 1000;
const MAX_PAGES = 200;

export class PluggyClientError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super("Pluggy request failed: " + code);
    this.name = "PluggyClientError";
  }
}

type JsonObject = Record<string, unknown>;
type Page<T> = { results?: T[]; totalPages?: number; next?: string | null };

export class PluggyClient implements FinanceProviderClient {
  private apiKey: string | null = null;
  private apiKeyExpiresAt = 0;

  constructor(
    private readonly credentials: { clientId: string; clientSecret: string },
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {
    if (!credentials.clientId.trim() || !credentials.clientSecret.trim()) throw new Error("Pluggy credentials are not configured.");
  }

  private url(path: string) {
    const url = new URL(path, PRODUCTION_API);
    if (url.origin !== PRODUCTION_API || url.protocol !== "https:" || url.username || url.password) throw new Error("Only the official Pluggy production API is permitted.");
    return url;
  }

  private async send(url: URL, body?: JsonObject, apiKey?: string): Promise<JsonObject> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      timer.unref?.();
      try {
        const response = await this.fetcher(url, {
          method: body ? "POST" : "GET",
          headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(apiKey ? { "X-API-KEY": apiKey } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
          signal: controller.signal,
        });
        if (!response.ok) {
          const code = "HTTP_" + response.status;
          try { await response.arrayBuffer(); } catch { /* Discard remote response text before retrying. */ }
          if ((response.status === 429 || response.status >= 500) && attempt < 2) {
            const retryAfter = Number(response.headers.get("retry-after"));
            const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(2_000, retryAfter * 1_000) : 250 * (2 ** attempt);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          throw new PluggyClientError(response.status, code);
        }
        const result = await response.json();
        if (!result || typeof result !== "object" || Array.isArray(result)) throw new PluggyClientError(502, "INVALID_RESPONSE");
        return result as JsonObject;
      } catch (error) {
        if (error instanceof PluggyClientError) throw error;
        throw new PluggyClientError(503, error instanceof Error && error.name === "AbortError" ? "TIMEOUT" : "UNAVAILABLE");
      } finally { clearTimeout(timer); }
    }
    throw new PluggyClientError(503, "RETRY_EXHAUSTED");
  }

  private async getApiKey() {
    if (this.apiKey && this.apiKeyExpiresAt > this.now() + 30_000) return this.apiKey;
    const result = await this.send(this.url("/auth"), { clientId: this.credentials.clientId, clientSecret: this.credentials.clientSecret });
    if (typeof result.apiKey !== "string" || result.apiKey.length < 16) throw new PluggyClientError(502, "INVALID_AUTH_RESPONSE");
    this.apiKey = result.apiKey;
    this.apiKeyExpiresAt = this.now() + API_KEY_LIFETIME_MS;
    return this.apiKey;
  }

  async testCredentials() {
    await this.getApiKey();
    return { authenticated: true, expiresAt: new Date(this.apiKeyExpiresAt).toISOString(), production: true };
  }

  async get(path: string) {
    return this.send(this.url(path), undefined, await this.getApiKey());
  }

  private async getPage<T>(path: string, params: Record<string, string>) {
    const results: T[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = this.url(path);
      for (const [key, value] of Object.entries({ ...params, page: String(page), pageSize: "500" })) url.searchParams.set(key, value);
      const response = await this.send(url, undefined, await this.getApiKey()) as Page<T>;
      if (!Array.isArray(response.results)) throw new PluggyClientError(502, "INVALID_PAGE_RESPONSE");
      results.push(...response.results);
      if (response.totalPages === undefined || page >= response.totalPages || response.results.length === 0) return results;
    }
    throw new PluggyClientError(502, "PAGE_LIMIT_EXCEEDED");
  }

  private async getCursorPages<T>(path: string, params: Record<string, string>) {
    const results: T[] = [];
    let current = path + "?" + new URLSearchParams(params).toString();
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await this.send(this.url(current), undefined, await this.getApiKey()) as Page<T>;
      if (!Array.isArray(response.results)) throw new PluggyClientError(502, "INVALID_CURSOR_RESPONSE");
      results.push(...response.results);
      if (!response.next) return results;
      if (!response.next.startsWith("?") || response.next.includes("#")) throw new PluggyClientError(502, "INVALID_CURSOR");
      current = path + response.next;
    }
    throw new PluggyClientError(502, "CURSOR_LIMIT_EXCEEDED");
  }

  getItem(itemId: string) { return this.get("/items/" + encodeURIComponent(itemId)); }
  getAccounts(itemId: string) { return this.getPage<JsonObject>("/accounts", { itemId }); }
  getBills(accountId: string) { return this.getPage<JsonObject>("/bills", { accountId }); }
  getTransactions(accountId: string, dateFrom?: string) {
    return this.getCursorPages<JsonObject>("/v2/transactions", { accountId, ...(dateFrom ? { dateFrom } : {}) });
  }
  getInvestments(itemId: string) {
    return this.getCursorPages<JsonObject>("/v2/investments", { itemId });
  }
}

export const PLUGGY_PRODUCTION_API = PRODUCTION_API;
