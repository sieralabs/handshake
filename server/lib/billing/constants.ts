import { PublicKey } from '@solana/web3.js';

export const USDC_MINT_MAINNET = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDC_DECIMALS = 6;
export const DEFAULT_TREASURY = '283KaftTNJVVi1SX8JzGhK61L6e5AiUGXvdzte4mafsK';
export const DEFAULT_SIWS_DOMAIN = 'handshake.sieralabs.com';

export type ApiTierId = 'explorer' | 'pro_trial' | 'pro' | 'institutional';

export interface ApiTierSpec {
  id: ApiTierId;
  name: string;
  rank: number;
  rpmLimit: number;
  monthlyQuota: number;
  amountAtomic: number;
  priceUsdc: number;
  durationDays: number | null;
  paid: boolean;
}

export const API_TIERS: Record<ApiTierId, ApiTierSpec> = {
  explorer: {
    id: 'explorer',
    name: 'Explorer',
    rank: 0,
    rpmLimit: 30,
    monthlyQuota: 10_000,
    amountAtomic: 0,
    priceUsdc: 0,
    durationDays: null,
    paid: false
  },
  pro_trial: {
    id: 'pro_trial',
    name: 'Pro 14-Day Trial',
    rank: 1,
    rpmLimit: 300,
    monthlyQuota: 100_000,
    amountAtomic: 0,
    priceUsdc: 0,
    durationDays: 14,
    paid: false
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    rank: 2,
    rpmLimit: 300,
    monthlyQuota: 100_000,
    amountAtomic: 49_000_000,
    priceUsdc: 49,
    durationDays: 30,
    paid: true
  },
  institutional: {
    id: 'institutional',
    name: 'Institutional',
    rank: 3,
    rpmLimit: 1_500,
    monthlyQuota: 2_000_000,
    amountAtomic: 499_000_000,
    priceUsdc: 499,
    durationDays: 30,
    paid: true
  }
};

export function isCanonicalSolanaKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed) || trimmed !== value) return false;
  try {
    return new PublicKey(trimmed).toBase58() === trimmed;
  } catch {
    return false;
  }
}

export function isCanonicalSolanaAddress(value: unknown): value is string {
  if (!isCanonicalSolanaKey(value)) return false;
  try {
    return PublicKey.isOnCurve(new PublicKey(value).toBytes());
  } catch {
    return false;
  }
}

export function getTreasuryAddress(): string {
  const configured = process.env.HANDSHAKE_TREASURY;
  if (configured === undefined || configured.trim() === '') return DEFAULT_TREASURY;
  const trimmed = configured.trim();
  if (!isCanonicalSolanaKey(trimmed)) {
    throw new Error('HANDSHAKE_TREASURY must be a canonical Solana public key.');
  }
  return trimmed;
}

export function getSiwsDomain(): string {
  const configured = process.env.HANDSHAKE_SIWS_DOMAIN?.trim().toLowerCase();
  if (!configured) return DEFAULT_SIWS_DOMAIN;
  const withoutScheme = configured.replace(/^https?:\/\//, '');
  const host = withoutScheme.split('/')[0]?.trim();
  return host || DEFAULT_SIWS_DOMAIN;
}
