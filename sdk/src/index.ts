const DEFAULT_BASE_URL = "https://handshake.sieralabs.com";

export interface HandshakeClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof fetch;
}

export class HandshakeApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly detail?: string;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown, code?: string, detail?: string) {
    super(message);
    this.name = "HandshakeApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.body = body;
  }
}

export interface HealthResponse {
  status: "ok";
  service: "handshake";
  version: string;
  timestamp: string;
}

export type SignalStatus = "verified" | "caution" | "unknown" | "error";

export interface SignalEvidence {
  source: "coingecko" | "helius";
  kind: "token" | "market" | "onchain";
  data: Record<string, unknown>;
}

export interface ProviderError {
  source: "coingecko" | "helius";
  code: "not_configured" | "request_failed" | "invalid_response";
  message: string;
}

export interface SignalCheck {
  code: string;
  label: string;
  detail: string;
  severity: "positive" | "warning" | "negative" | "neutral";
  source: "coingecko" | "helius" | "handshake";
}

export interface SignalCard {
  mint: string;
  status: SignalStatus;
  score: number | null;
  confidence: number | null;
  reasons: string[];
  checks: SignalCheck[];
  token: SignalEvidence[];
  market: SignalEvidence[];
  onchain: SignalEvidence[];
  checkedAt: string;
  freshness: "live" | "partial" | "unavailable";
  sources: string[];
  attribution: Record<string, string>;
  errors: ProviderError[];
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export class HandshakeClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HandshakeClientOptions = {}) {
    const rawBaseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (rawBaseUrl.includes("?") || rawBaseUrl.includes("#")) {
      throw new TypeError("baseUrl must not include a query or fragment");
    }
    const parsedBaseUrl = new URL(rawBaseUrl);
    this.baseUrl = parsedBaseUrl.toString().replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    if (this.apiKey && parsedBaseUrl.protocol !== "https:") {
      throw new TypeError("apiKey requires an https baseUrl");
    }
    const customFetch = options.fetch;
    this.fetchImpl = customFetch
      ? (input, init) => customFetch(input, init)
      : (input, init) => fetch(input, init);
  }

  async health(): Promise<HealthResponse> {
    return this.request<HealthResponse>("/api/health", { sendApiKey: false });
  }

  async signal(mint: string): Promise<SignalCard> {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
      throw new TypeError("signal mint must be 32-44 base58 characters");
    }
    try {
      return await this.request<SignalCard>(`/api/signal/${encodeURIComponent(mint)}`, { sendApiKey: true });
    } catch (error) {
      if (error instanceof HandshakeApiError && error.status === 503 && isSignalCard(error.body)) {
        return error.body;
      }
      throw error;
    }
  }

  private async request<T>(path: string, options: { sendApiKey: boolean }): Promise<T> {
    const headers = new Headers();
    headers.set("accept", "application/json");
    if (this.apiKey && options.sendApiKey) {
      headers.set("x-api-key", this.apiKey);
    }

    const response = await this.fetchImpl(new URL(path.replace(/^\/+/, ""), `${this.baseUrl}/`), {
      headers,
      ...(options.sendApiKey && this.apiKey ? { redirect: "error" as const } : {}),
    });
    const text = await response.text();
    const body = parseJson(text);

    if (!response.ok) {
      throw apiError(response.status, body, text);
    }
    return body as T;
  }
}

function isSignalCard(body: unknown): body is SignalCard {
  if (!isRecord(body)) {
    return false;
  }
  const card = body as Partial<SignalCard>;
  return typeof card.mint === "string"
    && (card.status === "verified" || card.status === "caution" || card.status === "unknown" || card.status === "error")
    && isNullableNumber(card.score)
    && isNullableNumber(card.confidence)
    && isStringArray(card.reasons)
    && Array.isArray(card.checks) && card.checks.every(isSignalCheck)
    && Array.isArray(card.token) && card.token.every(isSignalEvidence)
    && Array.isArray(card.market) && card.market.every(isSignalEvidence)
    && Array.isArray(card.onchain) && card.onchain.every(isSignalEvidence)
    && typeof card.checkedAt === "string"
    && (card.freshness === "live" || card.freshness === "partial" || card.freshness === "unavailable")
    && isStringArray(card.sources)
    && isStringRecord(card.attribution)
    && Array.isArray(card.errors) && card.errors.every(isProviderError);
}

function isNullableNumber(value: unknown): value is number | null {
  return typeof value === "number" || value === null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === "string");
}

function isSignalEvidence(value: unknown): value is SignalEvidence {
  if (!isRecord(value)) {
    return false;
  }
  const evidence = value as Partial<SignalEvidence>;
  return (evidence.source === "coingecko" || evidence.source === "helius")
    && (evidence.kind === "token" || evidence.kind === "market" || evidence.kind === "onchain")
    && isRecord(evidence.data);
}

function isSignalCheck(value: unknown): value is SignalCheck {
  if (!isRecord(value)) {
    return false;
  }
  const check = value as Partial<SignalCheck>;
  return typeof check.code === "string"
    && typeof check.label === "string"
    && typeof check.detail === "string"
    && (check.severity === "positive" || check.severity === "warning" || check.severity === "negative" || check.severity === "neutral")
    && (check.source === "coingecko" || check.source === "helius" || check.source === "handshake");
}

function isProviderError(value: unknown): value is ProviderError {
  if (!isRecord(value)) {
    return false;
  }
  const error = value as Partial<ProviderError>;
  return (error.source === "coingecko" || error.source === "helius")
    && (error.code === "not_configured" || error.code === "request_failed" || error.code === "invalid_response")
    && typeof error.message === "string";
}

function parseJson(text: string): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function apiError(status: number, body: unknown, text: string): HandshakeApiError {
  if (typeof body === "object" && body !== null) {
    const errorBody = body as ApiErrorBody;
    const code = errorBody.error?.code;
    const detail = errorBody.error?.message;
    const message = detail ? `Handshake API error ${status}: ${detail}` : `Handshake API error ${status}`;
    return new HandshakeApiError(status, message, body, code, detail);
  }
  const detail = text || undefined;
  return new HandshakeApiError(status, `Handshake API error ${status}${detail ? `: ${detail}` : ""}`, body, undefined, detail);
}
