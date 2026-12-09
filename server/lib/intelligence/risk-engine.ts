import { PublicKey } from '@solana/web3.js';

export type RiskStatus = 'Genuine' | 'Caution' | 'LookalikeRisk' | 'Unknown';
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
  firstObservedAt?: number | Date;
  paymentHistory?: { inboundPayments: number; distinctSenders: number; totalLamports: number; firstPaymentAt?: number | Date | null };
  dustEvidence?: { inboundDustPayments: number; distinctDustSenders: number; totalDustLamports: number; firstDustAt?: number | Date | null };
  complete?: boolean;
}

export interface RiskEngineInput {
  market?: MarketEvidence;
  solana?: SolanaEvidence;
  now?: number | Date;
  freshnessWindowMs?: number;
  thinLiquidityUsd?: number;
  concentratedHolderPercent?: number;
  lookalike?: { matched: boolean; canonicalMint: string; identityKey: string };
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
    | 'KNOWN_LOOKALIKE'
    | 'DUST_FUNDING'
    | 'EARLY_FUNDED'
    | 'PAYMENT_HISTORY'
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
  return left !== undefined && right !== undefined && left === right;
}

function sameLabel(left?: string, right?: string): boolean {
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

  if (input.lookalike?.matched) {
    addReason(reasons, 'KNOWN_LOOKALIKE', `This mint is a known lookalike for ${input.lookalike.canonicalMint}.`, 'negative');
    negativeSignals += 3;
    availableSignals += 1;
  }

  const addresses = [...new Set([market?.address, solana?.mintAddress].filter((value): value is string => value !== undefined))];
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
    ((market?.expectedSymbol !== undefined && market.symbol !== undefined && sameLabel(market.expectedSymbol, market.symbol)) &&
      (market.expectedName !== undefined && market.name !== undefined && sameLabel(market.expectedName, market.name)) &&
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

  const mintAuthorityActive = typeof solana?.mintAuthority === 'string' && solana.mintAuthority.trim().length > 0;
  const freezeAuthorityActive = typeof solana?.freezeAuthority === 'string' && solana.freezeAuthority.trim().length > 0;
  if (solana?.mintAuthority !== undefined && (solana.mintAuthority === null || mintAuthorityActive)) {
    availableSignals += 1;
    if (mintAuthorityActive) {
      addReason(reasons, 'ACTIVE_MINT_AUTHORITY', 'Mint authority is active.', 'warning');
      negativeSignals += 2;
    } else {
      positiveSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Mint authority is revoked.', 'positive');
    }
  }
  if (solana?.freezeAuthority !== undefined && (solana.freezeAuthority === null || freezeAuthorityActive)) {
    availableSignals += 1;
    if (freezeAuthorityActive) {
      addReason(reasons, 'ACTIVE_FREEZE_AUTHORITY', 'Freeze authority is active.', 'warning');
      negativeSignals += 2;
    } else {
      positiveSignals += 1;
      addReason(reasons, 'SUPPORTING_EVIDENCE', 'Freeze authority is revoked.', 'positive');
    }
  }

  if (solana?.paymentHistory && Number.isFinite(solana.paymentHistory.inboundPayments) && solana.paymentHistory.inboundPayments > 0) {
    addReason(reasons, 'PAYMENT_HISTORY', 'Observed inbound payment history supports this finding.', 'warning');
  }
  if (solana?.dustEvidence && Number.isFinite(solana.dustEvidence.inboundDustPayments) && solana.dustEvidence.inboundDustPayments > 0) {
    addReason(reasons, 'DUST_FUNDING', 'Observed inbound dust funding supports this finding.', 'warning');
  }
  if (input.lookalike?.matched && solana?.paymentHistory?.firstPaymentAt && solana?.firstObservedAt) {
    const paymentAt = timestamp(solana.paymentHistory.firstPaymentAt);
    const observedAt = timestamp(solana.firstObservedAt);
    if (paymentAt !== undefined && observedAt !== undefined && paymentAt <= observedAt) addReason(reasons, 'EARLY_FUNDED', 'Inbound funding was observed early in the available history.', 'warning');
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
  const hasIdentityRisk = input.lookalike?.matched || suspiciousIdentity || reasons.some((reason) => reason.code === 'INVALID_ADDRESS' || reason.code === 'NON_CANONICAL_ADDRESS');
  const hasAuthorityRisk = reasons.some((reason) => reason.code === 'ACTIVE_MINT_AUTHORITY' || reason.code === 'ACTIVE_FREEZE_AUTHORITY');
  const status: RiskStatus = hasIdentityRisk
    ? 'LookalikeRisk'
    : hasAuthorityRisk
      ? 'Caution'
      : sufficientForScore && positiveSignals >= 2 && negativeSignals === 0
        ? 'Genuine'
        : 'Unknown';
  const confidence = Math.min(1, Math.max(0, (addressEvidence + availableSignals) / 7));
  const positiveScore = Math.min(100, positiveSignals * 20);
  const score = sufficientForScore ? Math.max(0, Math.min(100, Math.round(positiveScore - negativeSignals * 15))) : undefined;

  return { status, ...(score === undefined ? {} : { score }), confidence, freshness, ...(age === undefined ? {} : { freshnessAgeMs: age }), reasons };
}

export const assessRisk = evaluateRisk;
