import { PublicKey } from '@solana/web3.js';

export type RiskStatus = 'Genuine' | 'LookalikeRisk' | 'Unknown';
export type Freshness = 'fresh' | 'stale' | 'missing';

export interface MarketEvidence {
  address?: string;
  canonicalAddress?: string;
  name?: string;
  symbol?: string;
  expectedName?: string;
  expectedSymbol?: string;
  liquidityUsd?: number;
  volume24hUsd?: number;
  holderCount?: number;
  topHolderPercent?: number;
  suspiciousIdentity?: boolean;
  observedAt?: number | Date;
  complete?: boolean;
}

export interface SolanaEvidence {
  mintAddress?: string;
  decimals?: number;
  mintAuthority?: string | null;
  freezeAuthority?: string | null;
  holderCount?: number;
  topHolderPercent?: number;
  observedAt?: number | Date;
  complete?: boolean;
}

export interface RiskEngineInput {
  market?: MarketEvidence;
  solana?: SolanaEvidence;
  now?: number | Date;
  freshnessWindowMs?: number;
  thinLiquidityUsd?: number;
  concentratedHolderPercent?: number;
}

export interface RiskReason {
  code:
    | 'INVALID_ADDRESS'
    | 'NON_CANONICAL_ADDRESS'
    | 'THIN_LIQUIDITY'
    | 'CONCENTRATED_HOLDERS'
    | 'ACTIVE_MINT_AUTHORITY'
    | 'ACTIVE_FREEZE_AUTHORITY'
    | 'SUSPICIOUS_IDENTITY'
    | 'STALE_DATA'
    | 'MISSING_DATA'
    | 'SUPPORTING_EVIDENCE';
  message: string;
  severity: 'positive' | 'warning' | 'negative' | 'neutral';
}

export interface RiskEngineOutput {
  status: RiskStatus;
  score?: number;
  confidence: number;
  freshness: Freshness;
  freshnessAgeMs?: number;
  reasons: RiskReason[];
}

const DEFAULT_FRESHNESS_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_THIN_LIQUIDITY_USD = 10_000;
const DEFAULT_CONCENTRATED_HOLDER_PERCENT = 35;
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function timestamp(value: number | Date | undefined): number | undefined {
  if (value === undefined) return undefined;
  const result = value instanceof Date ? value.getTime() : value;
  return Number.isFinite(result) ? result : undefined;
}

function validSolanaAddress(value: string | undefined): boolean {
  if (value === undefined || !BASE58.test(value)) return false;
  try {
    return new PublicKey(value).toBytes().length === 32;
  } catch {
    return false;
  }
}

function sameIdentity(left?: string, right?: string): boolean {
  return left !== undefined && right !== undefined && left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

function addReason(reasons: RiskReason[], code: RiskReason['code'], message: string, severity: RiskReason['severity']): void {
  reasons.push({ code, message, severity });
}

/**
 * Deterministic risk classification. This function never infers absent chain or market facts.
 * It performs no network access and only emits a score when at least two independent
 * evidence signals (including a valid address) are available.
 */
export function evaluateRisk(input: RiskEngineInput): RiskEngineOutput {
  const market = input.market;
  const solana = input.solana;
  const now = timestamp(input.now) ?? Date.now();
  const freshnessWindowMs = input.freshnessWindowMs ?? DEFAULT_FRESHNESS_WINDOW_MS;
  const thinLiquidityUsd = input.thinLiquidityUsd ?? DEFAULT_THIN_LIQUIDITY_USD;
  const concentratedHolderPercent = input.concentratedHolderPercent ?? DEFAULT_CONCENTRATED_HOLDER_PERCENT;
  const reasons: RiskReason[] = [];
  let negativeSignals = 0;
  let positiveSignals = 0;
  let availableSignals = 0;
  let addressEvidence = 0;

  const addresses = [market?.address, solana?.mintAddress].filter((value): value is string => value !== undefined);
  for (const address of addresses) {
    if (!validSolanaAddress(address)) {
      addReason(reasons, 'INVALID_ADDRESS', 'Address evidence is not a valid canonical Solana address.', 'negative');
      negativeSignals += 2;
    } else {
      addressEvidence += 1;
      availableSignals += 1;
    }
  }
  if (market?.canonicalAddress !== undefined && market.address !== undefined) {
    if (!validSolanaAddress(market.canonicalAddress)) {
      addReason(reasons, 'INVALID_ADDRESS', 'The supplied canonical address is invalid.', 'negative');
      negativeSignals += 2;
    } else if (!sameIdentity(market.address, market.canonicalAddress)) {
      addReason(reasons, 'NON_CANONICAL_ADDRESS', 'The observed address differs from the supplied canonical address.', 'negative');
      negativeSignals += 3;
    } else {
      positiveSignals += 1;
      availableSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Observed address matches the supplied canonical address.', 'positive');
    }
  }

  const suspiciousIdentity = market?.suspiciousIdentity === true ||
    (market?.address !== undefined && market?.canonicalAddress !== undefined && !sameIdentity(market.address, market.canonicalAddress)) ||
    ((market?.expectedSymbol !== undefined && market.symbol !== undefined && sameIdentity(market.expectedSymbol, market.symbol)) &&
      (market.expectedName !== undefined && market.name !== undefined && sameIdentity(market.expectedName, market.name)) &&
      market.address !== undefined && market.canonicalAddress !== undefined && !sameIdentity(market.address, market.canonicalAddress));
  if (suspiciousIdentity) {
    addReason(reasons, 'SUSPICIOUS_IDENTITY', 'Name or symbol resembles a known identity without matching its canonical address.', 'negative');
    negativeSignals += 3;
    availableSignals += 1;
  }

  if (market?.liquidityUsd !== undefined) {
    availableSignals += 1;
    if (!Number.isFinite(market.liquidityUsd) || market.liquidityUsd < thinLiquidityUsd) {
      addReason(reasons, 'THIN_LIQUIDITY', `Liquidity is below the ${thinLiquidityUsd.toLocaleString()} USD safety threshold.`, 'warning');
      negativeSignals += 2;
    } else {
      positiveSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Liquidity is above the configured safety threshold.', 'positive');
    }
  }

  const topHolderPercent = solana?.topHolderPercent ?? market?.topHolderPercent;
  if (topHolderPercent !== undefined) {
    availableSignals += 1;
    if (!Number.isFinite(topHolderPercent) || topHolderPercent > concentratedHolderPercent) {
      addReason(reasons, 'CONCENTRATED_HOLDERS', `The largest holder controls more than ${concentratedHolderPercent}% of supply.`, 'warning');
      negativeSignals += 2;
    } else {
      positiveSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Holder concentration is below the configured threshold.', 'positive');
    }
  }

  if (solana?.mintAuthority !== undefined) {
    availableSignals += 1;
    if (solana.mintAuthority !== null) {
      addReason(reasons, 'ACTIVE_MINT_AUTHORITY', 'Mint authority is active.', 'warning');
      negativeSignals += 2;
    } else {
      positiveSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Mint authority is revoked.', 'positive');
    }
  }
  if (solana?.freezeAuthority !== undefined) {
    availableSignals += 1;
    if (solana.freezeAuthority !== null) {
      addReason(reasons, 'ACTIVE_FREEZE_AUTHORITY', 'Freeze authority is active.', 'warning');
      negativeSignals += 2;
    } else {
      positiveSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Freeze authority is revoked.', 'positive');
    }
  }

  const observations = [timestamp(market?.observedAt), timestamp(solana?.observedAt)].filter((value): value is number => value !== undefined);
  const age = observations.length > 0 ? Math.max(0, now - Math.min(...observations)) : undefined;
  const freshness: Freshness = age === undefined ? 'missing' : age > freshnessWindowMs ? 'stale' : 'fresh';
  if (freshness === 'stale') {
    addReason(reasons, 'STALE_DATA', 'Evidence is older than the freshness window.', 'warning');
    negativeSignals += 1;
  } else if (freshness === 'missing') {
    addReason(reasons, 'MISSING_DATA', 'Evidence has no observation timestamp.', 'neutral');
  }

  const sufficientForScore = addressEvidence > 0 && availableSignals >= 2 && freshness !== 'missing';
  const hasStrongNegative = negativeSignals >= 3 || suspiciousIdentity;
  const status: RiskStatus = hasStrongNegative ? 'LookalikeRisk' : sufficientForScore && positiveSignals >= 2 && negativeSignals === 0 ? 'Genuine' : 'Unknown';
  const confidence = Math.min(1, Math.max(0, (addressEvidence + availableSignals) / 7));
  const score = sufficientForScore ? Math.max(0, Math.min(100, Math.round(100 - negativeSignals * 15 + positiveSignals * 8))) : undefined;

  return { status, ...(score === undefined ? {} : { score }), confidence, freshness, ...(age === undefined ? {} : { freshnessAgeMs: age }), reasons };
}

export const assessRisk = evaluateRisk;
