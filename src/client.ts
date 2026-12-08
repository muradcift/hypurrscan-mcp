const DEFAULT_BASE_URL = "https://api.hypurrscan.io";
const DEFAULT_TIMEOUT_MS = 10_000;
const ALIAS_CACHE_TTL_MS = 5 * 60_000;

export interface HypurrScanClientConfig {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}

export class HypurrScanApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly endpoint: string,
    public readonly details: string,
  ) {
    super(`HypurrScan API ${status} on ${endpoint}: ${details}`);
    this.name = "HypurrScanApiError";
  }
}

export class HypurrScanClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private aliasCache: { data: Record<string, string>; fetchedAt: number } | null = null;

  constructor(config: HypurrScanClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? process.env.HYPURRSCAN_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey ?? process.env.HYPURRSCAN_API_KEY;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async get<T>(path: string): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "hypurrscan-mcp/0.1.0",
    };

    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    const response = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new HypurrScanApiError(response.status, path, body.slice(0, 300) || response.statusText);
    }

    return (await response.json()) as T;
  }

  async getTopHolders(token: string, limit: number): Promise<unknown> {
    const safeToken = encodeURIComponent(token.trim());
    return this.get(`/holdersWithLimit/${safeToken}/${limit}`);
  }

  async getTwapOrders(tokenOrAddress: string): Promise<unknown[]> {
    const safeTarget = encodeURIComponent(tokenOrAddress.trim());
    const data = await this.get<unknown>(`/twap/${safeTarget}`);
    return Array.isArray(data) ? data : [];
  }

  async getTokenDetails(token: string): Promise<Record<string, unknown>> {
    const safeToken = encodeURIComponent(token.trim());
    return this.get<Record<string, unknown>>(`/tokenDetails/${safeToken}`);
  }

  async getGlobalAliases(): Promise<Record<string, string>> {
    const now = Date.now();
    if (this.aliasCache && now - this.aliasCache.fetchedAt < ALIAS_CACHE_TTL_MS) {
      return this.aliasCache.data;
    }
    const raw = await this.get<Record<string, string>>("/globalAliases");
    const normalized: Record<string, string> = {};
    for (const [addr, label] of Object.entries(raw)) {
      normalized[addr.toLowerCase()] = label;
    }
    this.aliasCache = { data: normalized, fetchedAt: now };
    return normalized;
  }

  async getAddressProfile(address: string): Promise<{
    address: string;
    alias: string | null;
    details: Record<string, unknown>;
    tags: Record<string, unknown>;
    ranks: Record<string, number>;
  }> {
    const cleaned = address.trim();
    const safeAddr = encodeURIComponent(cleaned);

    const [details, tags, ranks, aliases] = await Promise.all([
      this.get<Record<string, unknown>>(`/addressDetails/${safeAddr}`).catch(() => ({})),
      this.get<Record<string, unknown>>(`/tags/${safeAddr}`).catch(() => ({})),
      this.get<Record<string, number>>(`/rank/${safeAddr}`).catch(() => ({})),
      this.getGlobalAliases().catch(() => ({} as Record<string, string>)),
    ]);

    return {
      address: cleaned,
      alias: aliases[cleaned.toLowerCase()] ?? null,
      details,
      tags,
      ranks,
    };
  }

  async getPastAuctions(): Promise<Array<Record<string, unknown>>> {
    const data = await this.get<unknown>("/pastAuctions");
    return Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
  }
}
