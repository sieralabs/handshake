import { PublicKey } from '@solana/web3.js';

export type SignalStatus = 'verified' | 'caution' | 'unknown' | 'error';

export interface SignalEvidence {
  source: 'coingecko' | 'helius';
  kind: 'token' | 'market' | 'onchain';
  data: Record<string, unknown>;
}

export interface ProviderError {
  source: 'coingecko' | 'helius';
  code: 'not_configured' | 'request_failed' | 'invalid_response';
  message: string;
}

export interface SignalCard {
  mint: string;
  status: SignalStatus;
  score: number | null;
  confidence: number | null;
  reasons: string[];
  token: SignalEvidence[];
  market: SignalEvidence[];
  onchain: SignalEvidence[];
  checkedAt: string;
  freshness: 'live' | 'partial' | 'unavailable';
  sources: string[];
  attribution: Record<string, string>;
  errors: ProviderError[];
}

export interface SignalProviders {
  coinGecko: () => Promise<ProviderPayload>;
  helius: () => Promise<ProviderPayload>;
}

export interface ProviderPayload {
  token?: Record<string, unknown>;
  market?: Record<string, unknown>;
  onchain?: Record<string, unknown>;
}

export function isCanonicalSolanaMint(value: string): boolean {
  if (!value || value.length < 32 || value.length > 44 || !/^[1-9A-HJ-NP-Za-km-z]+$/.test(value)) return false;
  try {
    return new PublicKey(value).toBase58() === value;
  } catch {
    return false;
  }
}

function errorFrom(source: ProviderError['source'], error: unknown): ProviderError {
  if (error instanceof ProviderFailure) return { source, code: error.code, message: error.message };
  return { source, code: 'request_failed', message: 'Provider request failed.' };
}

export class ProviderFailure extends Error {
  constructor(public readonly code: ProviderError['code'], message: string) {
    super(message);
    this.name = 'ProviderFailure';
  }
}

export async function buildSignalCard(
  mint: string,
  providers: SignalProviders,
  checkedAt = new Date()
): Promise<SignalCard> {
  const [coinGecko, helius] = await Promise.allSettled([providers.coinGecko(), providers.helius()]);
  const errors: ProviderError[] = [];
  const payloads: Array<{ source: 'coingecko' | 'helius'; value?: ProviderPayload }> = [];

  if (coinGecko.status === 'fulfilled') payloads.push({ source: 'coingecko', value: coinGecko.value });
  else errors.push(errorFrom('coingecko', coinGecko.reason));
  if (helius.status === 'fulfilled') payloads.push({ source: 'helius', value: helius.value });
  else errors.push(errorFrom('helius', helius.reason));

  const token: SignalEvidence[] = [];
  const market: SignalEvidence[] = [];
  const onchain: SignalEvidence[] = [];
  for (const payload of payloads) {
    if (payload.value?.token) token.push({ source: payload.source, kind: 'token', data: payload.value.token });
    if (payload.value?.market) market.push({ source: payload.source, kind: 'market', data: payload.value.market });
    if (payload.value?.onchain) onchain.push({ source: payload.source, kind: 'onchain', data: payload.value.onchain });
  }

  const evidenceCount = token.length + market.length + onchain.length;
  const sources = payloads.map(({ source }) => source);
  const hasMarket = market.length > 0;
  const hasOnchain = onchain.length > 0;
  const score = evidenceCount === 0 ? null : Math.min(100, (hasMarket ? 40 : 0) + (hasOnchain ? 40 : 0) + (token.length ? 20 : 0));
  const status: SignalStatus = errors.length === 2 ? 'error' : evidenceCount === 0 ? 'unknown' : score !== null && score >= 80 ? 'verified' : 'caution';
  const reasons = errors.length
    ? errors.map((error) => `${error.source}: ${error.message}`)
    : evidenceCount === 0
      ? ['No provider evidence was returned.']
      : [hasOnchain ? 'On-chain metadata was returned by Helius.' : 'No on-chain evidence was returned.', hasMarket ? 'Market data was returned by CoinGecko.' : 'No market evidence was returned.'];

  return {
    mint,
    status,
    score,
    confidence: score === null ? null : Math.round((sources.length / 2) * 100),
    reasons,
    token,
    market,
    onchain,
    checkedAt: checkedAt.toISOString(),
    freshness: sources.length === 2 ? 'live' : sources.length === 1 ? 'partial' : 'unavailable',
    sources,
    attribution: { coingecko: 'CoinGecko', helius: 'Helius' },
    errors
  };
}

const JSON_HEADERS = { accept: 'application/json' };

async function fetchJson(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, { ...init, headers: { ...JSON_HEADERS, ...init?.headers }, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new ProviderFailure('request_failed', `Provider returned HTTP ${response.status}.`);
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object') throw new ProviderFailure('invalid_response', 'Provider returned an invalid response.');
  return body as Record<string, unknown>;
}

export function createDefaultSignalProviders(mint: string): SignalProviders {
  return {
    async coinGecko() {
      const apiKey = process.env.COINGECKO_API_KEY;
      if (!apiKey) throw new ProviderFailure('not_configured', 'CoinGecko is not configured.');
      const baseUrl = (process.env.COINGECKO_BASE_URL ?? 'https://api.coingecko.com/api/v3').replace(/\/+$/, '');
      const plan = process.env.COINGECKO_API_PLAN ?? 'demo';
      const header = plan === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';
      const body = await fetchJson(`${baseUrl}/coins/solana/contract/${mint}`, { headers: { [header]: apiKey } });
      return { token: { name: body.name, symbol: body.symbol, image: body.image }, market: { market_data: body.market_data, last_updated: body.last_updated } };
    },
    async helius() {
      const apiKey = process.env.HELIUS_API_KEY;
      if (!apiKey) throw new ProviderFailure('not_configured', 'Helius is not configured.');
      const baseUrl = (process.env.HELIUS_BASE_URL ?? 'https://api-mainnet.helius-rpc.com').replace(/\/+$/, '');
      const body = await fetchJson(`${baseUrl}/?api-key=${encodeURIComponent(apiKey)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 'signal-card', method: 'getAsset', params: { id: mint } }) });
      const result = body.result;
      if (!result || typeof result !== 'object') throw new ProviderFailure('invalid_response', 'Helius returned no asset metadata.');
      return { token: { ...(result as Record<string, unknown>).content as Record<string, unknown> }, onchain: { interface: (result as Record<string, unknown>).interface, ownership: (result as Record<string, unknown>).ownership, authorities: (result as Record<string, unknown>).authorities } };
    }
  };
}
