import { describe, expect, it } from 'vitest';
import { evaluateRisk } from '../lib/intelligence/risk-engine.js';

const MINT = 'So11111111111111111111111111111111111111112';
const OTHER = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const NOW = 1_700_000_000_000;

const healthy = {
  market: {
    address: MINT,
    canonicalAddress: MINT,
    liquidityUsd: 50_000,
    topHolderPercent: 20,
    observedAt: NOW,
  },
  solana: {
    mintAddress: MINT,
    mintAuthority: null,
    freezeAuthority: null,
    observedAt: NOW,
  },
  now: NOW,
};

describe('risk engine', () => {
  it('classifies sufficiently supported immutable evidence as Genuine', () => {
    const result = evaluateRisk(healthy);
    expect(result.status).toBe('Genuine');
    expect(result.score).toBeDefined();
    expect(result.freshness).toBe('fresh');
    expect(result.confidence).toBeGreaterThan(0);
  });

  it('flags invalid and non-canonical identity plus active authorities', () => {
    const result = evaluateRisk({
      market: { address: 'not-a-solana-address', canonicalAddress: MINT, suspiciousIdentity: true, observedAt: NOW },
      solana: { mintAddress: MINT, mintAuthority: OTHER, freezeAuthority: OTHER, observedAt: NOW },
      now: NOW,
    });
    expect(result.status).toBe('LookalikeRisk');
    expect(result.reasons.map((reason) => reason.code)).toEqual(expect.arrayContaining([
      'INVALID_ADDRESS', 'SUSPICIOUS_IDENTITY', 'ACTIVE_MINT_AUTHORITY', 'ACTIVE_FREEZE_AUTHORITY',
    ]));
  });

  it('returns Caution for active authorities without an identity mismatch', () => {
    const result = evaluateRisk({
      market: { address: MINT, canonicalAddress: MINT, liquidityUsd: 50_000, topHolderPercent: 20, observedAt: NOW },
      solana: { mintAddress: MINT, mintAuthority: OTHER, freezeAuthority: null, observedAt: NOW },
      now: NOW,
    });
    expect(result.status).toBe('Caution');
    expect(result.score).toBeLessThan(100);
  });

  it('ignores blank authority values instead of treating them as active', () => {
    const result = evaluateRisk({
      market: { address: MINT, canonicalAddress: MINT, liquidityUsd: 50_000, topHolderPercent: 20, observedAt: NOW },
      solana: { mintAddress: MINT, mintAuthority: '  ', freezeAuthority: '', observedAt: NOW },
      now: NOW,
    });
    expect(result.reasons.some((reason) => reason.code === 'ACTIVE_MINT_AUTHORITY')).toBe(false);
    expect(result.reasons.some((reason) => reason.code === 'ACTIVE_FREEZE_AUTHORITY')).toBe(false);
  });

  it('keeps differently cased addresses distinct', () => {
    const result = evaluateRisk({
      market: { address: MINT.toLowerCase(), canonicalAddress: MINT, observedAt: NOW },
      solana: { mintAddress: MINT, observedAt: NOW },
      now: NOW,
    });
    expect(result.reasons.some((reason) => reason.code === 'NON_CANONICAL_ADDRESS')).toBe(true);
  });

  it('does not fabricate a score when evidence is incomplete or timestamps are absent', () => {
    const result = evaluateRisk({ market: { address: MINT }, solana: { mintAddress: MINT } });
    expect(result.status).toBe('Unknown');
    expect(result.score).toBeUndefined();
    expect(result.freshness).toBe('missing');
    expect(result.reasons.some((reason) => reason.code === 'MISSING_DATA')).toBe(true);
  });

  it('treats threshold values as safe at the exact boundary', () => {
    const result = evaluateRisk({
      market: { address: MINT, canonicalAddress: MINT, liquidityUsd: 10_000, topHolderPercent: 35, observedAt: NOW },
      solana: { mintAddress: MINT, mintAuthority: null, freezeAuthority: null, observedAt: NOW },
      now: NOW,
    });
    expect(result.status).toBe('Genuine');
    expect(result.reasons.some((reason) => reason.code === 'THIN_LIQUIDITY')).toBe(false);
    expect(result.reasons.some((reason) => reason.code === 'CONCENTRATED_HOLDERS')).toBe(false);
  });

  it('does not call a symbol/name match alone a lookalike', () => {
    const result = evaluateRisk({
      market: { address: MINT, symbol: 'SOL', name: 'Wrapped SOL', expectedSymbol: 'SOL', expectedName: 'Wrapped SOL', observedAt: NOW },
      solana: { mintAddress: MINT, observedAt: NOW },
      now: NOW,
    });
    expect(result.status).toBe('Unknown');
    expect(result.reasons.some((reason) => reason.code === 'SUSPICIOUS_IDENTITY')).toBe(false);
  });

  it('requires an exact lookalike match and retains corroborating payment reasons', () => {
    const result = evaluateRisk({ ...healthy, lookalike: { matched: true, canonicalMint: OTHER, identityKey: 'fixture' }, solana: { ...healthy.solana, firstObservedAt: NOW, paymentHistory: { inboundPayments: 1, distinctSenders: 1, totalLamports: 1, firstPaymentAt: NOW }, dustEvidence: { inboundDustPayments: 1, distinctDustSenders: 1, totalDustLamports: 1 } } });
    expect(result.status).toBe('LookalikeRisk');
    expect(result.reasons.map((reason) => reason.code)).toEqual(expect.arrayContaining(['KNOWN_LOOKALIKE', 'PAYMENT_HISTORY', 'DUST_FUNDING', 'EARLY_FUNDED']));
  });

  it('does not classify dust evidence alone as a lookalike', () => {
    const result = evaluateRisk({ market: { address: MINT, canonicalAddress: MINT, observedAt: NOW }, solana: { mintAddress: MINT, observedAt: NOW, dustEvidence: { inboundDustPayments: 1, distinctDustSenders: 1, totalDustLamports: 1 } }, now: NOW });
    expect(result.status).not.toBe('LookalikeRisk');
    expect(result.reasons.some((reason) => reason.code === 'KNOWN_LOOKALIKE')).toBe(false);
  });

  it('marks old evidence stale and keeps the score bounded', () => {
    const result = evaluateRisk({ ...healthy, now: NOW + 2_000, freshnessWindowMs: 1_000 });
    expect(result.freshness).toBe('stale');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});
