import { ApiError, upstreamError, type Upstream } from './errors.js';
import { assertServerSecret } from './validation.js';
export interface HttpClient { get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>; post<T>(path: string, body: unknown, query?: Record<string, string | number | undefined>): Promise<T>; }
export interface ClientOptions { baseUrl: string; apiKey: string | undefined; upstream: Upstream; timeoutMs?: number; fetchImpl?: typeof fetch; }
export function createClient(options: ClientOptions): HttpClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? Number(process.env.API_TIMEOUT_MS ?? 8000);
  const baseUrl = options.baseUrl.endsWith('/') ? options.baseUrl : `${options.baseUrl}/`;
  async function request<T>(method: 'GET' | 'POST', path: string, query: Record<string, string | number | undefined> = {}, body?: unknown): Promise<T> {
    const url = new URL(path.replace(/^\/+/, ''), baseUrl);
    Object.entries(query).forEach(([key, value]) => value !== undefined && url.searchParams.set(key, String(value)));
    const headers: Record<string, string> = { accept: 'application/json' };
    if (method === 'POST') headers['content-type'] = 'application/json';
    if (options.upstream === 'helius') { if (options.apiKey) url.searchParams.set('api-key', options.apiKey); }
    else if (options.apiKey) headers[process.env.COINGECKO_API_PLAN === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = options.apiKey;
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, { method, headers, signal: controller.signal, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw upstreamError(options.upstream, response.status, response.headers.get('retry-after'));
      return await response.json() as T;
    } catch (error) { if (error instanceof ApiError) throw error; if ((error as Error).name === 'AbortError') throw new ApiError('UPSTREAM_TIMEOUT', `${options.upstream} request timed out`, 504); throw new ApiError('UPSTREAM_UNAVAILABLE', `${options.upstream} request failed`, 502); }
    finally { clearTimeout(timer); }
  }
  return { get: <T>(path: string, query?: Record<string, string | number | undefined>) => request<T>('GET', path, query), post: <T>(path: string, body: unknown, query?: Record<string, string | number | undefined>) => request<T>('POST', path, query, body) };
}
export function coingeckoClient(options: Partial<ClientOptions> = {}) {
  const plan = process.env.COINGECKO_API_PLAN ?? 'demo';
  if (plan !== 'demo' && plan !== 'pro') throw new Error('COINGECKO_API_PLAN must be demo or pro');
  const baseUrl = options.baseUrl ?? process.env.COINGECKO_BASE_URL ?? 'https://api.coingecko.com/api/v3';
  try { new URL(baseUrl); } catch { throw new Error('COINGECKO_BASE_URL must be a valid URL'); }
  return createClient({ baseUrl, apiKey: options.apiKey ?? process.env.COINGECKO_API_KEY, upstream: 'coingecko', ...options });
}
export function heliusClient(options: Partial<ClientOptions> = {}) { const key = assertServerSecret('HELIUS_API_KEY', options.apiKey ?? process.env.HELIUS_API_KEY); return createClient({ baseUrl: process.env.HELIUS_BASE_URL ?? 'https://api-mainnet.helius-rpc.com', apiKey: key, upstream: 'helius', ...options }); }
