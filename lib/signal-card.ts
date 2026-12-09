import { PublicKey } from '@solana/web3.js';
import { matchKnownLookalike, type KnownLookalikeMatch } from '../server/lib/intelligence/lookalike-registry';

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

export interface SignalCheck {
  code: string;
  label: string;
  detail: string;
  severity: 'positive' | 'warning' | 'negative' | 'neutral';
  source: 'coingecko' | 'helius' | 'handshake';
}

export interface SignalCard {
  mint: string;
  status: SignalStatus;
  score: number | null;
  confidence: number | null;
  reasons: string[];
  checks: SignalCheck[];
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
  lookalike?: () => Promise<{ match?: KnownLookalikeMatch }>;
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

function normalizedMarketPrice(data: Record<string, unknown>): number | undefined {
  const direct = data.priceUsd;
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  const marketData = data.market_data as { current_price?: Record<string, unknown> } | undefined;
  const nested = marketData?.current_price?.usd;
  return typeof nested === 'number' && Number.isFinite(nested) ? nested : undefined;
}

function normalizedMarketVolume(data: Record<string, unknown>): number | undefined {
  const direct = data.volume24hUsd;
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  const marketData = data.market_data as { total_volume?: Record<string, unknown> } | undefined;
  const nested = marketData?.total_volume?.usd;
  return typeof nested === 'number' && Number.isFinite(nested) ? nested : undefined;
}

function buildStructuredChecks(
  token: SignalEvidence[],
  market: SignalEvidence[],
  onchain: SignalEvidence[],
  errors: ProviderError[]
): SignalCheck[] {
  const checks: SignalCheck[] = [];

  if (token.length > 0) {
    const cgToken = token.find((t) => t.source === 'coingecko')?.data;
    const hToken = token.find((t) => t.source === 'helius')?.data;
    const cgSym = typeof cgToken?.symbol === 'string' ? cgToken.symbol.trim().toLowerCase() : null;
    const hMeta = hToken?.metadata as Record<string, unknown> | undefined;
    const hSym = typeof hMeta?.symbol === 'string' ? hMeta.symbol.trim().toLowerCase() : null;
    if (cgSym && hSym && cgSym !== hSym) {
      checks.push({
        code: 'SYMBOL_MISMATCH',
        label: 'Symbol mismatch across sources',
        detail: `CoinGecko reports ${cgSym.toUpperCase()} while on-chain metadata reports ${hSym.toUpperCase()}.`,
        severity: 'warning',
        source: 'handshake'
      });
    } else {
      checks.push({
        code: 'IDENTITY_PRESENT',
        label: 'Token identity verified',
        detail: 'Metadata resolved for the requested canonical mint address.',
        severity: 'positive',
        source: token[0].source
      });
    }
  }

  const marketPayload = market[0]?.data;
  const priceUsd = marketPayload ? normalizedMarketPrice(marketPayload) : undefined;
  const volUsd = marketPayload ? normalizedMarketVolume(marketPayload) : undefined;
  if (priceUsd !== undefined) {
    checks.push({
      code: 'MARKET_ACTIVE',
      label: 'Active CoinGecko market',
      detail:
        typeof volUsd === 'number' && volUsd < 10_000
          ? 'Market price found, but 24h volume is thin (< $10,000).'
          : 'Live USD market context and volume returned by CoinGecko.',
      severity: typeof volUsd === 'number' && volUsd < 10_000 ? 'warning' : 'positive',
      source: 'coingecko'
    });
  } else {
    checks.push({
      code: 'NO_MARKET',
      label: 'No CoinGecko market context',
      detail: 'No verified market pricing was returned for this mint.',
      severity: 'warning',
      source: 'coingecko'
    });
  }

  const oc = onchain[0]?.data;
  if (oc) {
    if (oc.mintAuthority === null || (typeof oc.mintAuthority === 'string' && oc.mintAuthority.length > 0)) {
      const activeMint = typeof oc.mintAuthority === 'string';
      checks.push({
        code: activeMint ? 'ACTIVE_MINT_AUTHORITY' : 'REVOKED_MINT_AUTHORITY',
        label: activeMint ? 'Mint authority active' : 'Mint authority revoked',
        detail: activeMint
          ? 'An authority key can still mint additional supply.'
          : 'Supply is fixed; mint authority is disabled.',
        severity: activeMint ? 'warning' : 'positive',
        source: 'helius'
      });
    }
    if (oc.freezeAuthority === null || (typeof oc.freezeAuthority === 'string' && oc.freezeAuthority.length > 0)) {
      const activeFreeze = typeof oc.freezeAuthority === 'string';
      checks.push({
        code: activeFreeze ? 'ACTIVE_FREEZE_AUTHORITY' : 'REVOKED_FREEZE_AUTHORITY',
        label: activeFreeze ? 'Freeze authority active' : 'Freeze authority disabled',
        detail: activeFreeze
          ? 'An authority key can freeze token accounts.'
          : 'Token accounts cannot be frozen by an issuer.',
        severity: activeFreeze ? 'warning' : 'positive',
        source: 'helius'
      });
    }
    if (typeof oc.top10Share === 'number' && Number.isFinite(oc.top10Share)) {
      const pct = (oc.top10Share * 100).toFixed(1);
      checks.push({
        code: oc.top10Share > 0.5 ? 'CONCENTRATED_HOLDERS' : 'DISTRIBUTED_HOLDERS',
        label: `Top-10 holders control ${pct}%`,
        detail:
          oc.top10Share > 0.5
            ? 'Over half of observed supply is concentrated in the top 10 accounts.'
            : 'Observed largest-account distribution is below 50%.',
        severity: oc.top10Share > 0.5 ? 'warning' : 'positive',
        source: 'helius'
      });
    }
    if (!('mintAuthority' in oc) && !('freezeAuthority' in oc)) {
      checks.push({
        code: 'ONCHAIN_METADATA',
        label: 'On-chain asset verified',
        detail: 'Asset account returned by Helius.',
        severity: 'positive',
        source: 'helius'
      });
    }
  }

  for (const err of errors) {
    checks.push({
      code: `${err.source.toUpperCase()}_UNAVAILABLE`,
      label: `${err.source === 'coingecko' ? 'CoinGecko' : 'Helius'} unavailable`,
      detail: err.message,
      severity: 'negative',
      source: err.source
    });
  }

  return checks;
}

export async function buildSignalCard(
  mint: string,
  providers: SignalProviders,
  checkedAt = new Date()
): Promise<SignalCard> {
  const [coinGecko, helius] = await Promise.allSettled([providers.coinGecko(), providers.helius()]);
  const lookalike = providers.lookalike ? await providers.lookalike() : undefined;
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
    if (payload.value?.onchain) {
      const data = payload.value.onchain;
      const authorities = data.authorities && typeof data.authorities === 'object' ? data.authorities as Record<string, unknown> : undefined;
      const normalized = { ...data };
      if (!('mintAuthority' in normalized) && authorities && 'mintAuthority' in authorities) {
        normalized.mintAuthority = authorities.mintAuthority;
      }
      if (!('freezeAuthority' in normalized) && authorities && 'freezeAuthority' in authorities) {
        normalized.freezeAuthority = authorities.freezeAuthority;
      }
      onchain.push({
        source: payload.source,
        kind: 'onchain',
        data: normalized
      });
    }
  }

  const evidenceCount = token.length + market.length + onchain.length;
  const sources = payloads.map(({ source }) => source);
  const hasMarket = market.some((entry) => normalizedMarketPrice(entry.data) !== undefined);
  const hasOnchain = onchain.length > 0;
  const checks = buildStructuredChecks(token, market, onchain, errors);

  const activeMintAuthority = onchain.some((entry) => typeof entry.data.mintAuthority === 'string' && entry.data.mintAuthority.length > 0);
  const activeFreezeAuthority = onchain.some((entry) => typeof entry.data.freezeAuthority === 'string' && entry.data.freezeAuthority.length > 0);
  let score = evidenceCount === 0 ? null : Math.max(0, Math.min(100, (hasMarket ? 40 : 0) + (hasOnchain ? 40 : 0) + (token.length ? 20 : 0) - (activeMintAuthority ? 30 : 0) - (activeFreezeAuthority ? 30 : 0)));
  if (score !== null && checks.some((c) => c.code === 'SYMBOL_MISMATCH')) {
    score = Math.max(0, score - 25);
  }
  if (lookalike?.match) {
    checks.push({ code: 'KNOWN_LOOKALIKE', label: 'Known lookalike mint', detail: `This mint is listed as an impersonation of ${lookalike.match.canonicalMint}.`, severity: 'negative', source: 'handshake' });
  }
  const status: SignalStatus = lookalike?.match
    ? 'caution'
    : errors.length === 2
      ? 'error'
      : evidenceCount === 0
        ? 'unknown'
        : activeMintAuthority || activeFreezeAuthority
          ? 'caution'
          : score !== null && score >= 80
            ? 'verified'
            : 'caution';

  const reasons = errors.length
    ? errors.map((error) => `${error.source}: ${error.message}`)
    : evidenceCount === 0
      ? ['No provider evidence was returned.']
      : [
          hasOnchain ? 'On-chain metadata was returned by Helius.' : 'No on-chain evidence was returned.',
          hasMarket ? 'Market data was returned by CoinGecko.' : 'No market evidence was returned.',
          ...(activeMintAuthority ? ['Mint authority is active.'] : []),
          ...(activeFreezeAuthority ? ['Freeze authority is active.'] : []),
          ...(lookalike?.match ? [`This mint is a known lookalike for ${lookalike.match.canonicalMint}.`] : [])
        ];

  return {
    mint,
    status,
    score,
    confidence: score === null ? null : Math.round((sources.length / 2) * 100),
    reasons,
    checks,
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
    async lookalike() {
      return { match: matchKnownLookalike(mint) ?? undefined };
    },
    async coinGecko() {
      const apiKey = process.env.COINGECKO_API_KEY;
      if (!apiKey) throw new ProviderFailure('not_configured', 'CoinGecko is not configured.');
      const baseUrl = (process.env.COINGECKO_BASE_URL ?? 'https://api.coingecko.com/api/v3').replace(/\/+$/, '');
      const plan = process.env.COINGECKO_API_PLAN ?? 'demo';
      const header = plan === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';

      const [coinRes, chartRes] = await Promise.allSettled([
        fetchJson(`${baseUrl}/coins/solana/contract/${mint}`, { headers: { [header]: apiKey } }),
        fetchJson(`${baseUrl}/coins/solana/contract/${mint}/market_chart?vs_currency=usd&days=7`, { headers: { [header]: apiKey } })
      ]);

      if (coinRes.status === 'rejected') throw coinRes.reason;
      const body = coinRes.value;
      const md = body.market_data as Record<string, unknown> | undefined;
      const currentPrice = (md?.current_price as Record<string, number> | undefined)?.usd;
      const marketCap = (md?.market_cap as Record<string, number> | undefined)?.usd;
      const totalVolume = (md?.total_volume as Record<string, number> | undefined)?.usd;
      const change24h = typeof md?.price_change_percentage_24h === 'number' ? md.price_change_percentage_24h : undefined;

      let sparkline: number[] | undefined;
      if (chartRes.status === 'fulfilled' && Array.isArray(chartRes.value.prices)) {
        const rawPrices = (chartRes.value.prices as unknown[])
          .map((pt) => (Array.isArray(pt) && typeof pt[1] === 'number' ? pt[1] : null))
          .filter((v): v is number => v !== null && Number.isFinite(v));
        if (rawPrices.length > 1) {
          const step = Math.max(1, Math.floor(rawPrices.length / 24));
          sparkline = rawPrices.filter((_, idx) => idx % step === 0 || idx === rawPrices.length - 1).slice(0, 25);
        }
      }

      return {
        token: {
          name: body.name,
          symbol: body.symbol,
          image: body.image,
          coingeckoUrl: typeof body.id === 'string' ? `https://www.coingecko.com/en/coins/${encodeURIComponent(body.id)}` : undefined
        },
        market: {
          market_data: {
            current_price: currentPrice !== undefined ? { usd: currentPrice } : undefined,
            price_change_percentage_24h: change24h,
            market_cap: marketCap !== undefined ? { usd: marketCap } : undefined,
            total_volume: totalVolume !== undefined ? { usd: totalVolume } : undefined
          },
          sparkline,
          last_updated: body.last_updated
        }
      };
    },
    async helius() {
      const apiKey = process.env.HELIUS_API_KEY;
      if (!apiKey) throw new ProviderFailure('not_configured', 'Helius is not configured.');
      const baseUrl = (process.env.HELIUS_BASE_URL ?? 'https://api-mainnet.helius-rpc.com').replace(/\/+$/, '');
      const rpcUrl = `${baseUrl}/?api-key=${encodeURIComponent(apiKey)}`;

      const [assetRes, largestRes] = await Promise.allSettled([
        fetchJson(rpcUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 'signal-card-asset', method: 'getAsset', params: { id: mint } })
        }),
        fetchJson(rpcUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 'signal-card-holders', method: 'getTokenLargestAccounts', params: [mint] })
        })
      ]);

      if (assetRes.status === 'rejected') throw assetRes.reason;
      const result = assetRes.value.result as Record<string, unknown> | undefined;
      if (!result || typeof result !== 'object') throw new ProviderFailure('invalid_response', 'Helius returned no asset metadata.');

      const tokenInfo = result.token_info as Record<string, unknown> | undefined;
      const decimals = typeof tokenInfo?.decimals === 'number' ? tokenInfo.decimals : undefined;
      const rawSupply = typeof tokenInfo?.supply === 'number' || typeof tokenInfo?.supply === 'string' ? Number(tokenInfo.supply) : undefined;
      const supplyUi = rawSupply !== undefined && Number.isFinite(rawSupply) && decimals !== undefined ? rawSupply / 10 ** decimals : undefined;
      const mintAuthority = typeof tokenInfo?.mint_authority === 'string'
        ? tokenInfo.mint_authority
        : tokenInfo?.mint_authority === null
          ? null
          : undefined;
      const freezeAuthority = typeof tokenInfo?.freeze_authority === 'string'
        ? tokenInfo.freeze_authority
        : tokenInfo?.freeze_authority === null
          ? null
          : undefined;
      const tokenProgram = typeof tokenInfo?.token_program === 'string' ? tokenInfo.token_program : undefined;

      let top10Share: number | undefined;
      if (largestRes.status === 'fulfilled' && rawSupply && rawSupply > 0) {
        const lResult = largestRes.value.result as { value?: Array<{ amount?: string }> } | undefined;
        const top10Sum = (lResult?.value ?? [])
          .slice(0, 10)
          .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
        if (Number.isFinite(top10Sum) && top10Sum > 0) {
          top10Share = Math.min(1, top10Sum / rawSupply);
        }
      }

      return {
        token: { ...(result.content as Record<string, unknown> | undefined) },
        onchain: {
          interface: result.interface,
          ownership: result.ownership,
          authorities: result.authorities,
          decimals,
          supplyUi,
          mintAuthority,
          freezeAuthority,
          tokenProgram,
          top10Share
        }
      };
    }
  };
}
