import { coingeckoClient, type HttpClient } from '../api/client.js';
import { ApiError } from '../api/errors.js';
import { genuineMintContract, pools as fetchPools, tokenInfo as fetchTokenInfo, fiatPrice } from '../api/coingecko.js';
import { contractId, currency, mintAddress } from '../api/validation.js';

export type IntelligenceStatus = 'ok' | 'partial' | 'error';

export interface MarketToken {
  id: string;
  name?: string;
  symbol?: string;
  image?: string;
  contractAddress?: string;
  decimals?: number;
}

export interface MarketPool {
  address?: string;
  name?: string;
  liquidityUsd?: number;
  baseTokenPriceUsd?: number;
  quoteTokenPriceUsd?: number;
}

export interface MarketData {
  token: MarketToken;
  price: number;
  currency: string;
  volume24h?: number;
  liquidityUsd?: number;
  pools?: MarketPool[];
}

export interface MarketAttribution {
  provider: 'CoinGecko';
  url: string;
  fetchedAt: string;
  freshnessMs: number;
}

export interface MarketIntelligenceSuccess {
  status: 'ok' | 'partial';
  data: MarketData;
  attribution: MarketAttribution;
  warnings: Array<{ source: string; code: string }>;
}

export interface MarketIntelligenceFailure {
  status: 'error';
  error: { code: string; message: string; httpStatus: number };
  attribution: MarketAttribution;
}

export type MarketIntelligenceResult = MarketIntelligenceSuccess | MarketIntelligenceFailure;

export interface MarketIntelligenceOptions {
  client?: HttpClient;
  currency?: string;
  now?: () => number;
  cacheTtlMs?: number;
  cacheMaxEntries?: number;
}

interface RawToken {
  id?: unknown;
  name?: unknown;
  symbol?: unknown;
  image?: unknown;
  contract_address?: unknown;
  detail_platforms?: Record<string, { contract_address?: unknown }>;
  decimals?: unknown;
}

interface RawPool {
  address?: unknown;
  name?: unknown;
  reserve_in_usd?: unknown;
  total_reserve_in_usd?: unknown;
  base_token_price_usd?: unknown;
  quote_token_price_usd?: unknown;
  attributes?: Record<string, unknown>;
}

interface CacheEntry { expiresAt: number; result: MarketIntelligenceResult }
const cache = new Map<string, CacheEntry>();

function unwrap<T>(value: T | { data?: T }): T {
  if (value && typeof value === 'object' && 'data' in value && value.data !== undefined) return value.data as T;
  return value as T;
}

function numberOrUndefined(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(number) ? number : undefined;
}

export function normalizeToken(value: unknown, requestedId: string): MarketToken {
  const token = unwrap(value as RawToken);
  if (!token || typeof token !== 'object') throw new ApiError('UPSTREAM_INVALID_DATA', 'CoinGecko returned invalid token data', 502);
  const raw = token as RawToken;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : requestedId;
  return {
    id,
    ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
    ...(typeof raw.symbol === 'string' ? { symbol: raw.symbol } : {}),
    ...(typeof raw.image === 'string' ? { image: raw.image } : {}),
    ...(typeof raw.contract_address === 'string' ? { contractAddress: raw.contract_address } : {}),
    ...(typeof raw.decimals === 'number' ? { decimals: raw.decimals } : {}),
  };
}

export function normalizePools(value: unknown): MarketPool[] {
  const unwrapped = unwrap(value as RawPool[] | { data?: RawPool[] });
  if (!Array.isArray(unwrapped)) return [];
  return unwrapped.filter((pool): pool is RawPool => !!pool && typeof pool === 'object').map((pool) => {
    const raw = pool.attributes && typeof pool.attributes === 'object' ? { ...pool, ...pool.attributes } : pool;
    const liquidity = numberOrUndefined(raw.reserve_in_usd ?? raw.total_reserve_in_usd);
    const basePrice = numberOrUndefined(raw.base_token_price_usd);
    const quotePrice = numberOrUndefined(raw.quote_token_price_usd);
    return {
      ...(typeof raw.address === 'string' ? { address: raw.address } : {}),
      ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
      ...(liquidity !== undefined ? { liquidityUsd: liquidity } : {}),
      ...(basePrice !== undefined ? { baseTokenPriceUsd: basePrice } : {}),
      ...(quotePrice !== undefined ? { quoteTokenPriceUsd: quotePrice } : {}),
    };
  });
}

function failure(error: unknown, attribution: MarketAttribution): MarketIntelligenceFailure {
  if (error instanceof ApiError) return { status: 'error', error: { code: error.code, message: error.message, httpStatus: error.status }, attribution };
  return { status: 'error', error: { code: 'UPSTREAM_UNAVAILABLE', message: 'CoinGecko request failed', httpStatus: 502 }, attribution };
}

function cacheKey(tokenId: string, selectedCurrency: string): string { return `${selectedCurrency}:${tokenId}`; }

export function clearMarketIntelligenceCache(): void { cache.clear(); }

export async function getMarketIntelligence(tokenId: string, options: MarketIntelligenceOptions = {}): Promise<MarketIntelligenceResult> {
  const isMint = (() => { try { mintAddress(tokenId); return true; } catch { return false; } })();
  if (!isMint) contractId(tokenId);
  const selectedCurrency = currency(options.currency ?? 'usd');
  const now = options.now ?? Date.now;
  const ttl = Math.max(0, options.cacheTtlMs ?? 30_000);
  const key = cacheKey(tokenId, selectedCurrency);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now()) {
    return {
      ...cached.result,
      attribution: {
        ...cached.result.attribution,
        freshnessMs: Math.max(0, now() - Date.parse(cached.result.attribution.fetchedAt)),
      },
    };
  }
  if (cached) cache.delete(key);

  const fetchedAtMs = now();
  const attribution: MarketAttribution = { provider: 'CoinGecko', url: 'https://www.coingecko.com/en/api', fetchedAt: new Date(fetchedAtMs).toISOString(), freshnessMs: 0 };
  const client = options.client ?? coingeckoClient();
  let lookupId = tokenId;
  try {
    if (isMint) {
      const resolved = await genuineMintContract(tokenId, client);
      const attributes = resolved.attributes as { coingecko_coin_id?: unknown } | undefined;
      if (typeof attributes?.coingecko_coin_id !== 'string' || !attributes.coingecko_coin_id) {
        return failure(new ApiError('DATA_UNAVAILABLE', 'CoinGecko did not resolve this Solana mint to a coin ID', 502), attribution);
      }
      lookupId = attributes.coingecko_coin_id;
    }
  } catch (error) {
    return failure(error, attribution);
  }
  const [tokenResult, priceResult, poolsResult] = await Promise.allSettled([
    fetchTokenInfo(lookupId, client),
    fiatPrice([lookupId], selectedCurrency, client),
    (() => { try { mintAddress(tokenId); return fetchPools(tokenId, { client }); } catch { return Promise.resolve([]); } })(),
  ]);

  if (tokenResult.status === 'rejected') {
    const result = failure(tokenResult.reason, attribution);
    return result;
  }
  if (priceResult.status === 'rejected') {
    const result = failure(priceResult.reason, attribution);
    return result;
  }

  const token = normalizeToken(tokenResult.value, tokenId);
  const prices = priceResult.value as Record<string, Record<string, unknown>>;
  const priceRow = prices[lookupId] ?? prices[tokenId] ?? prices[token.id];
  const price = numberOrUndefined(priceRow?.[selectedCurrency]);
  if (price === undefined) return failure(new ApiError('UPSTREAM_INVALID_DATA', 'CoinGecko returned no price for token', 502), attribution);
  const pools = poolsResult.status === 'fulfilled' ? normalizePools(poolsResult.value) : [];
  const liquidityUsd = pools.reduce((sum, pool) => sum + (pool.liquidityUsd ?? 0), 0) || undefined;
  const warnings = poolsResult.status === 'rejected' ? [{ source: 'pools', code: poolsResult.reason instanceof ApiError ? poolsResult.reason.code : 'UPSTREAM_UNAVAILABLE' }] : [];
  const result: MarketIntelligenceSuccess = {
    status: warnings.length ? 'partial' : 'ok',
    data: { token, price, currency: selectedCurrency, ...(liquidityUsd === undefined ? {} : { liquidityUsd }), ...(pools.length ? { pools } : {}) },
    attribution: { ...attribution, freshnessMs: Math.max(0, now() - fetchedAtMs) },
    warnings,
  };
  if (ttl > 0) {
    cache.set(key, { expiresAt: fetchedAtMs + ttl, result });
    const maxEntries = Math.max(1, options.cacheMaxEntries ?? 100);
    while (cache.size > maxEntries) cache.delete(cache.keys().next().value as string);
  }
  return result;
}
