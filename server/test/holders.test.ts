import { describe, expect, it } from 'vitest';
import { buildSignalCard, parseCoinGeckoHolders, ProviderFailure, type SignalProviders } from '../../lib/signal-card';

const usdc = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

function providers(market: Record<string, unknown>, onchain: Record<string, unknown>): SignalProviders {
  return {
    coinGecko: async () => ({ token: { name: 'USD Coin', symbol: 'usdc' }, market }),
    helius: async () => ({ onchain })
  };
}

describe('top-10 holder concentration', () => {
  it('parses the CoinGecko on-chain holders percentage', () => {
    expect(parseCoinGeckoHolders({
      data: { attributes: { holders: { count: 9670117, distribution_percentage: { top_10: '41.7718' }, last_updated: '2026-12-10T07:26:53Z' } } }
    })).toEqual({ top10Share: 0.417718, holderCount: 9670117, lastUpdated: '2026-12-10T07:26:53Z' });
    expect(parseCoinGeckoHolders({ data: { attributes: { holders: { distribution_percentage: { top_10: null } } } } })).toBeUndefined();
    expect(parseCoinGeckoHolders({ data: { attributes: { holders: { distribution_percentage: { top_10: '140' } } } } })).toBeUndefined();
  });

  it('prefers Helius largest-account concentration', async () => {
    const card = await buildSignalCard(usdc, providers({ priceUsd: 1, holders: { top10Share: 0.2 } }, { decimals: 6, top10Share: 0.6 }));
    const check = card.checks.find((item) => item.code === 'CONCENTRATED_HOLDERS');
    expect(check).toMatchObject({ label: 'Top-10 holders control 60.0%', source: 'helius', severity: 'warning' });
  });

  it('falls back to CoinGecko holder distribution when Helius has none', async () => {
    const card = await buildSignalCard(usdc, providers({ priceUsd: 1, holders: { top10Share: 0.417718 } }, { decimals: 6, supplyUi: 9e9 }));
    expect(card.checks.find((item) => item.code === 'DISTRIBUTED_HOLDERS')).toMatchObject({
      label: 'Top-10 holders control 41.8%',
      source: 'coingecko'
    });
    expect(card.checks.some((item) => item.code === 'HOLDERS_UNAVAILABLE')).toBe(false);
  });

  it('keeps CoinGecko holder data when the contract request fails', async () => {
    const card = await buildSignalCard(usdc, {
      coinGecko: async () => { throw new ProviderFailure('request_failed', 'Provider returned HTTP 500.', { top10Share: 0.9 }); },
      helius: async () => ({ onchain: { decimals: 6, supplyUi: 9e9 } })
    });
    expect(card.checks.find((item) => item.code === 'CONCENTRATED_HOLDERS')).toMatchObject({ label: 'Top-10 holders control 90.0%', source: 'coingecko' });
    expect(card.reasons).toContain('coingecko: Provider returned HTTP 500.');
    expect(card.score).toBe(40);
  });

  it('reports holder data unavailable instead of substituting decimals or supply', async () => {
    const card = await buildSignalCard(usdc, providers({ priceUsd: 1 }, { decimals: 6, supplyUi: 9e9 }));
    const check = card.checks.find((item) => item.code === 'HOLDERS_UNAVAILABLE');
    expect(check).toMatchObject({ label: 'Holder data unavailable', severity: 'neutral' });
    expect(card.checks.some((item) => /holders control/.test(item.label))).toBe(false);
  });
});
