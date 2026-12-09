import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { HttpClient } from '../lib/api/client.js';
import { clearMarketIntelligenceCache, getMarketIntelligence, normalizePools, normalizeToken } from '../lib/intelligence/coingecko-market.js';

const tokenId = 'handshake-token';

function clientFor(responses: Record<string, unknown>, error?: Error): HttpClient {
  const get: HttpClient['get'] = async <T>(path: string): Promise<T> => {
    if (error) throw error;
    const response = responses[path];
    if (response === undefined) throw new Error(`unexpected path: ${path}`);
    return response as T;
  };
  const post: HttpClient['post'] = async <T>(path: string): Promise<T> => {
    if (error) throw error;
    const response = responses[path];
    if (response === undefined) throw new Error(`unexpected path: ${path}`);
    return response as T;
  };
  return { get: vi.fn(get) as unknown as HttpClient['get'], post: vi.fn(post) as unknown as HttpClient['post'] };
}

describe('CoinGecko market intelligence', () => {
  beforeEach(() => clearMarketIntelligenceCache());

  it('normalizes token and pool payloads without inventing absent values', () => {
    expect(normalizeToken({ data: { id: tokenId, name: 'Handshake', symbol: 'HNS', decimals: 9 } }, tokenId)).toEqual({ id: tokenId, name: 'Handshake', symbol: 'HNS', decimals: 9 });
    expect(normalizePools({ data: [{ address: 'pool-1', reserve_in_usd: '123.45', base_token_price_usd: '1.2' }] })).toEqual([{ address: 'pool-1', liquidityUsd: 123.45, baseTokenPriceUsd: 1.2 }]);
    expect(normalizePools({ data: [{ address: 'pool-2', attributes: { address: 'pool-2', reserve_in_usd: '88.5', base_token_price_usd: '2.1' } }] })).toEqual([{ address: 'pool-2', liquidityUsd: 88.5, baseTokenPriceUsd: 2.1 }]);
    expect(normalizePools({ data: [{ address: 'pool-2', reserve_in_usd: 'not-a-number' }] })).toEqual([{ address: 'pool-2' }]);
  });

  it('returns market data, attribution, and caches successful reads', async () => {
    const client = clientFor({
      [`coins/${tokenId}`]: { data: { id: tokenId, name: 'Handshake', symbol: 'HNS' } },
      'simple/price': { [tokenId]: { usd: 1.25 } },
    });
    const first = await getMarketIntelligence(tokenId, { client, now: () => 1_000, cacheTtlMs: 60_000 });
    const second = await getMarketIntelligence(tokenId, { client, now: () => 1_001, cacheTtlMs: 60_000 });
    expect(first).toMatchObject({ status: 'ok', data: { price: 1.25, currency: 'usd', token: { symbol: 'HNS' } }, attribution: { provider: 'CoinGecko', freshnessMs: 0 } });
    expect(second).toMatchObject({ attribution: { fetchedAt: first.attribution.fetchedAt, freshnessMs: 1 } });
    expect(client.get).toHaveBeenCalledTimes(2);
  });

  it('maps upstream failures to a structured result without leaking credentials', async () => {
    const secret = ['super', 'secret', 'api', 'key'].join('-');
    const result = await getMarketIntelligence(tokenId, { client: clientFor({}, new Error(`request failed with ${secret}`)) });
    expect(result).toMatchObject({ status: 'error', error: { code: 'UPSTREAM_UNAVAILABLE', httpStatus: 502 } });
    expect(JSON.stringify(result)).not.toContain(secret);
  });

  it('does not require an API key when a client is injected', async () => {
    const client = clientFor({ [`coins/${tokenId}`]: { id: tokenId }, 'simple/price': { [tokenId]: { usd: 2 } } });
    const result = await getMarketIntelligence(tokenId, { client });
    expect(result.status).toBe('ok');
  });

  it('returns structured unavailable evidence when a mint has no CoinGecko coin ID', async () => {
    const mint = 'So11111111111111111111111111111111111111112';
    const client = clientFor({ [`onchain/networks/solana/tokens/${mint}`]: { data: { attributes: {} } } });
    const result = await getMarketIntelligence(mint, { client });
    expect(result).toMatchObject({ status: 'error', error: { code: 'DATA_UNAVAILABLE', httpStatus: 502 } });
  });
});
