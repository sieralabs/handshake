import { describe, expect, it } from 'vitest';
import { buildSignalCard, isCanonicalSolanaMint, ProviderFailure, type SignalProviders } from '../../lib/signal-card';

const mint = 'So11111111111111111111111111111111111111112';

function providers(overrides: Partial<SignalProviders> = {}): SignalProviders {
  return {
    coinGecko: async () => ({ token: { name: 'Wrapped SOL', symbol: 'SOL' }, market: { priceUsd: 100 } }),
    helius: async () => ({ onchain: { interface: 'Fungible' } }),
    ...overrides
  };
}

describe('Signal Card', () => {
  it('accepts only canonical Solana mints', () => {
    expect(isCanonicalSolanaMint(mint)).toBe(true);
    expect(isCanonicalSolanaMint('not-a-mint')).toBe(false);
    expect(isCanonicalSolanaMint('So1111111111111111111111111111111111111111')).toBe(false);
  });

  it('aggregates mocked provider evidence without fabricating fields', async () => {
    const card = await buildSignalCard(mint, providers(), new Date('2026-12-09T14:00:00.000Z'));
    expect(card.status).toBe('verified');
    expect(card.score).toBe(100);
    expect(card.confidence).toBe(100);
    expect(card.market[0].data).toEqual({ priceUsd: 100 });
    expect(card.onchain[0].data).toEqual({ interface: 'Fungible' });
    expect(card.checkedAt).toBe('2026-12-09T14:00:00.000Z');
    expect(card.sources).toEqual(['coingecko', 'helius']);
  });

  it('reports partial freshness and provider error state', async () => {
    const card = await buildSignalCard(mint, providers({ coinGecko: async () => { throw new ProviderFailure('not_configured', 'CoinGecko is not configured.'); } }));
    expect(card.status).toBe('caution');
    expect(card.freshness).toBe('partial');
    expect(card.errors).toEqual([{ source: 'coingecko', code: 'not_configured', message: 'CoinGecko is not configured.' }]);
    expect(card.market).toEqual([]);
  });

  it('does not claim evidence when both providers fail', async () => {
    const card = await buildSignalCard(mint, providers({
      coinGecko: async () => { throw new ProviderFailure('not_configured', 'CoinGecko is not configured.'); },
      helius: async () => { throw new ProviderFailure('not_configured', 'Helius is not configured.'); }
    }));
    expect(card.status).toBe('error');
    expect(card.score).toBeNull();
    expect(card.freshness).toBe('unavailable');
    expect(card.token).toEqual([]);
  });
});
