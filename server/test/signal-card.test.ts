import { describe, expect, it } from 'vitest';
import { buildSignalCard, downsampleSparkline, isCanonicalSolanaMint, normalizeHeliusAuthority, ProviderFailure, type SignalProviders } from '../../lib/signal-card';

const mint = 'So11111111111111111111111111111111111111112';

function providers(overrides: Partial<SignalProviders> = {}): SignalProviders {
  return {
    coinGecko: async () => ({ token: { name: 'Wrapped SOL', symbol: 'SOL' }, market: { priceUsd: 100 } }),
    helius: async () => ({ onchain: { interface: 'Fungible' } }),
    ...overrides
  };
}

describe('Signal Card', () => {
  it('normalizes Helius authority values without conflating null and missing', () => {
    expect(normalizeHeliusAuthority(null)).toBeNull();
    expect(normalizeHeliusAuthority(undefined)).toBeUndefined();
    expect(normalizeHeliusAuthority('Authority111')).toBe('Authority111');
  });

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

  it('deducts active authorities and preserves named Top-10 holder evidence', async () => {
    const card = await buildSignalCard(mint, providers({ helius: async () => ({ onchain: { interface: 'Fungible', authorities: { mintAuthority: 'MintAuth', freezeAuthority: 'FreezeAuth' }, holderConcentration: { status: 'available', value: { top10Share: 0.41 } } } }) }));
    expect(card.score).toBe(40);
    expect(card.status).toBe('caution');
    expect(card.reasons).toEqual(expect.arrayContaining(['Mint authority is active.', 'Freeze authority is active.']));
    expect((card.onchain[0].data.holderConcentration as { value: { top10Share: number } }).value.top10Share).toBe(0.41);
  });

  it('does not verify USDC while both authorities are active', async () => {
    const usdc = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    const card = await buildSignalCard(usdc, providers({
      helius: async () => ({
        onchain: { mintAuthority: 'USDCMintAuthority', freezeAuthority: 'USDCFreezeAuthority' }
      })
    }));
    expect(card.score).toBeLessThan(100);
    expect(card.status).not.toBe('verified');
    expect(card.reasons).toEqual(expect.arrayContaining([
      'Mint authority is active.',
      'Freeze authority is active.'
    ]));
  });

  it('does not treat whitespace-only authorities as active', async () => {
    const card = await buildSignalCard(mint, providers({
      helius: async () => ({ onchain: { mintAuthority: '  ', freezeAuthority: '' } })
    }));
    expect(card.status).toBe('verified');
    expect(card.score).toBe(100);
    expect(card.checks.some((check) => check.code === 'ACTIVE_MINT_AUTHORITY')).toBe(false);
    expect(card.checks.some((check) => check.code === 'ACTIVE_FREEZE_AUTHORITY')).toBe(false);
  });

  it('preserves revoked authorities as explicit null and keeps the card verified', async () => {
    const card = await buildSignalCard(mint, providers({ helius: async () => ({ onchain: { interface: 'Fungible', mintAuthority: null, freezeAuthority: null, tokenProgram: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', permanentDelegate: null } }) }));
    expect(card.status).toBe('verified');
    expect(card.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'REVOKED_MINT_AUTHORITY' }),
      expect.objectContaining({ code: 'REVOKED_FREEZE_AUTHORITY' }),
      expect.objectContaining({ code: 'NO_PERMANENT_DELEGATE' })
    ]));
  });

  it('downgrades a Token-2022 mint with a permanent delegate despite revoked authorities', async () => {
    const card = await buildSignalCard(mint, providers({ helius: async () => ({ onchain: {
      interface: 'Fungible',
      mintAuthority: null,
      freezeAuthority: null,
      tokenProgram: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
      permanentDelegate: 'Delegate1111111111111111111111111111111111111'
    } }) }));
    expect(card.status).toBe('caution');
    expect(card.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'PERMANENT_DELEGATE', severity: 'warning' })
    ]));
    expect(card.reasons).toContain('A permanent delegate can transfer or burn holder tokens.');
  });

  it('turns an injected exact lookalike match into caution', async () => {
    const card = await buildSignalCard(mint, providers({ lookalike: async () => ({ match: { identityKey: 'x', enteredMint: mint, canonicalMint: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb' } }) }));
    expect(card.status).toBe('caution');
    expect(card.reasons.some((reason) => reason.includes('known lookalike'))).toBe(true);
  });

  it('preserves a lookalike caution when both providers fail', async () => {
    const card = await buildSignalCard(mint, providers({
      coinGecko: async () => { throw new ProviderFailure('request_failed', 'CoinGecko unavailable.'); },
      helius: async () => { throw new ProviderFailure('request_failed', 'Helius unavailable.'); },
      lookalike: async () => ({ match: { identityKey: 'x', enteredMint: mint, canonicalMint: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb' } })
    }));
    expect(card.status).toBe('caution');
    expect(card.score).toBeNull();
    expect(card.checks.some((check) => check.code === 'KNOWN_LOOKALIKE')).toBe(true);
    expect(card.reasons[0]).toBe('This mint is a known lookalike for TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb.');
  });
  it('preserves the opening and closing prices when downsampling long sparkline series', () => {
    const raw = [100, ...Array.from({ length: 168 }, (_, i) => 95 - i * 0.03), 110];
    const sampled = downsampleSparkline(raw);
    expect(sampled.length).toBe(25);
    expect(sampled[0]).toBe(100);
    expect(sampled.at(-1)).toBe(110);
  });
});
