import { PublicKey } from '@solana/web3.js';
import { TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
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

export function downsampleSparkline(rawPrices: number[], maxPoints = 25): number[] {
  const finite = rawPrices.filter((value) => Number.isFinite(value));
  if (finite.length <= 1) return [];
  if (finite.length <= maxPoints) return finite;
  const sampled: number[] = [];
  const prefixSlots = maxPoints - 1;
  for (let slot = 0; slot < prefixSlots; slot += 1) {
    const idx = Math.floor((slot * (finite.length - 1)) / prefixSlots);
    sampled.push(finite[idx]);
  }
  sampled.push(finite[finite.length - 1]);
  return sampled;
}

function isActiveAuthority(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function permanentDelegateFromTokenInfo(
  tokenInfo: Record<string, unknown> | undefined,
  mintExtensions: Record<string, unknown> | undefined,
  tokenProgram: string | undefined
): string | null | undefined {
  if (tokenProgram !== TOKEN_2022_PROGRAM_ID.toBase58()) return null;
  const nested = mintExtensions?.permanent_delegate;
  if (nested && typeof nested === 'object' && 'delegate' in nested) {
    const delegate = (nested as Record<string, unknown>).delegate;
    return typeof delegate === 'string' && delegate.trim() ? delegate : delegate === null ? null : undefined;
  }
  if (typeof tokenInfo?.permanent_delegate === 'string' && tokenInfo.permanent_delegate.trim()) return tokenInfo.permanent_delegate;
  if (tokenInfo?.permanent_delegate === null) return null;
  const extensions = tokenInfo?.extensions;
  if (!Array.isArray(extensions)) return undefined;
  const extension = extensions.find((entry) => {
    if (!entry || typeof entry !== 'object') return false;
    const name = (entry as Record<string, unknown>).extension ?? (entry as Record<string, unknown>).type;
    return name === 'permanentDelegate' || name === 'permanent_delegate';
  });
  if (!extension || typeof extension !== 'object') return null;
  const state = (extension as Record<string, unknown>).state;
  const stateRecord = state && typeof state === 'object' ? state as Record<string, unknown> : {};
  const delegate = stateRecord.delegate ?? stateRecord.permanentDelegate ?? stateRecord.permanent_delegate ?? (extension as Record<string, unknown>).delegate;
  return typeof delegate === 'string' && delegate.trim() ? delegate : undefined;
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
  constructor(
    public readonly code: ProviderError['code'],
    message: string,
    public readonly holders?: ReturnType<typeof parseCoinGeckoHolders>
  ) {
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

function finiteShare(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : undefined;
}

/** Top-10 holder share of supply: Helius largest accounts first, CoinGecko on-chain holders second. */
export function resolveTop10Share(
  onchain: SignalEvidence[],
  market: SignalEvidence[]
): { share: number; source: 'helius' | 'coingecko' } | undefined {
  const helius = finiteShare(onchain.find((entry) => entry.source === 'helius')?.data.top10Share);
  if (helius !== undefined) return { share: helius, source: 'helius' };
  const holders = market.find((entry) => entry.source === 'coingecko')?.data.holders as Record<string, unknown> | undefined;
  const coingecko = finiteShare(holders?.top10Share);
  if (coingecko !== undefined) return { share: coingecko, source: 'coingecko' };
  return undefined;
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
    if (oc.mintAuthority === null || isActiveAuthority(oc.mintAuthority)) {
      const activeMint = isActiveAuthority(oc.mintAuthority);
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
    if (oc.freezeAuthority === null || isActiveAuthority(oc.freezeAuthority)) {
      const activeFreeze = isActiveAuthority(oc.freezeAuthority);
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
    if (oc.tokenProgram === TOKEN_2022_PROGRAM_ID.toBase58()) {
      if (isActiveAuthority(oc.permanentDelegate)) {
        checks.push({
          code: 'PERMANENT_DELEGATE',
          label: 'Permanent delegate can transfer or burn holder tokens',
          detail: 'A Token-2022 permanent delegate can transfer or burn tokens from holder accounts.',
          severity: 'warning',
          source: 'helius'
        });
      } else if (oc.permanentDelegate === null) {
        checks.push({
          code: 'NO_PERMANENT_DELEGATE',
          label: 'No permanent delegate',
          detail: 'No Token-2022 permanent delegate was present in the fetched mint extensions.',
          severity: 'positive',
          source: 'helius'
        });
      } else {
        checks.push({
          code: 'PERMANENT_DELEGATE_UNKNOWN',
          label: 'Permanent delegate status unavailable',
          detail: 'The fetched Token-2022 mint data did not include enough extension data to determine permanent-delegate status.',
          severity: 'warning',
          source: 'helius'
        });
      }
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

  const holders = resolveTop10Share(onchain, market);
  if (holders) {
    const pct = (holders.share * 100).toFixed(1);
    const concentrated = holders.share > 0.5;
    checks.push({
      code: concentrated ? 'CONCENTRATED_HOLDERS' : 'DISTRIBUTED_HOLDERS',
      label: `Top-10 holders control ${pct}%`,
      detail: concentrated
        ? 'Over half of supply is concentrated in the top 10 holders.'
        : 'Top-10 holder share of supply is below 50%.',
      severity: concentrated ? 'warning' : 'positive',
      source: holders.source
    });
  } else if (oc || marketPayload) {
    checks.push({
      code: 'HOLDERS_UNAVAILABLE',
      label: 'Holder data unavailable',
      detail: 'No provider returned top-10 holder concentration for this mint.',
      severity: 'neutral',
      source: 'handshake'
    });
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
  const partialHolders = coinGecko.status === 'rejected' && coinGecko.reason instanceof ProviderFailure ? coinGecko.reason.holders : undefined;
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
  if (partialHolders) market.push({ source: 'coingecko', kind: 'market', data: { holders: partialHolders } });
  const checks = buildStructuredChecks(token, market, onchain, errors);

  const activeMintAuthority = onchain.some((entry) => isActiveAuthority(entry.data.mintAuthority));
  const activeFreezeAuthority = onchain.some((entry) => isActiveAuthority(entry.data.freezeAuthority));
  const activePermanentDelegate = onchain.some((entry) => entry.data.tokenProgram === TOKEN_2022_PROGRAM_ID.toBase58() && isActiveAuthority(entry.data.permanentDelegate));
  const unknownPermanentDelegate = onchain.some((entry) => entry.data.tokenProgram === TOKEN_2022_PROGRAM_ID.toBase58() && entry.data.permanentDelegate === undefined);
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
        : activeMintAuthority || activeFreezeAuthority || activePermanentDelegate || unknownPermanentDelegate
          ? 'caution'
          : score !== null && score >= 80
            ? 'verified'
            : 'caution';

  const riskReasons = [
    ...(activeMintAuthority ? ['Mint authority is active.'] : []),
    ...(activeFreezeAuthority ? ['Freeze authority is active.'] : []),
    ...(activePermanentDelegate ? ['A permanent delegate can transfer or burn holder tokens.'] : []),
    ...(unknownPermanentDelegate ? ['Permanent delegate status could not be confirmed from the fetched Token-2022 mint data.'] : []),
    ...(lookalike?.match ? [`This mint is a known lookalike for ${lookalike.match.canonicalMint}.`] : [])
  ];
  const reasons = errors.length
    ? [...riskReasons, ...errors.map((error) => `${error.source}: ${error.message}`)]
    : evidenceCount === 0
      ? [...riskReasons, 'No provider evidence was returned.']
      : [
          hasOnchain ? 'On-chain metadata was returned by Helius.' : 'No on-chain evidence was returned.',
          hasMarket ? 'Market data was returned by CoinGecko.' : 'No market evidence was returned.',
          ...riskReasons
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

export function normalizeHeliusAuthority(value: unknown): string | null | undefined {
  return typeof value === 'string' ? value : value === null ? null : undefined;
}

async function fetchJson(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, { ...init, headers: { ...JSON_HEADERS, ...init?.headers }, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new ProviderFailure('request_failed', `Provider returned HTTP ${response.status}.`);
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object') throw new ProviderFailure('invalid_response', 'Provider returned an invalid response.');
  return body as Record<string, unknown>;
}

/** Parse CoinGecko on-chain token info holders (`distribution_percentage.top_10` is a percent string). */
export function parseCoinGeckoHolders(body: Record<string, unknown>): { top10Share: number; holderCount?: number; lastUpdated?: string } | undefined {
  const attributes = (body.data as Record<string, unknown> | undefined)?.attributes as Record<string, unknown> | undefined;
  const holders = attributes?.holders as Record<string, unknown> | undefined;
  const distribution = holders?.distribution_percentage as Record<string, unknown> | undefined;
  const raw = distribution?.top_10;
  const percent = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : typeof raw === 'number' ? raw : NaN;
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return undefined;
  return {
    top10Share: percent / 100,
    holderCount: typeof holders?.count === 'number' ? holders.count : undefined,
    lastUpdated: typeof holders?.last_updated === 'string' ? holders.last_updated : undefined
  };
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

      const [coinRes, chartRes, holdersRes] = await Promise.allSettled([
        fetchJson(`${baseUrl}/coins/solana/contract/${mint}`, { headers: { [header]: apiKey } }),
        fetchJson(`${baseUrl}/coins/solana/contract/${mint}/market_chart?vs_currency=usd&days=7`, { headers: { [header]: apiKey } }),
        fetchJson(`${baseUrl}/onchain/networks/solana/tokens/${mint}/info`, { headers: { [header]: apiKey } })
      ]);

      if (coinRes.status === 'rejected') {
        const holders = holdersRes.status === 'fulfilled' ? parseCoinGeckoHolders(holdersRes.value) : undefined;
        if (!holders) throw coinRes.reason;
        const failure = errorFrom('coingecko', coinRes.reason);
        throw new ProviderFailure(failure.code, failure.message, holders);
      }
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
        const sampled = downsampleSparkline(rawPrices);
        if (sampled.length > 1) sparkline = sampled;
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
          holders: holdersRes.status === 'fulfilled' ? parseCoinGeckoHolders(holdersRes.value) : undefined,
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
      const mintAuthority = normalizeHeliusAuthority(tokenInfo?.mint_authority);
      const freezeAuthority = normalizeHeliusAuthority(tokenInfo?.freeze_authority);
      const tokenProgram = typeof tokenInfo?.token_program === 'string' ? tokenInfo.token_program : undefined;
      const mintExtensions = result.mint_extensions && typeof result.mint_extensions === 'object'
        ? result.mint_extensions as Record<string, unknown>
        : undefined;
      const permanentDelegate = permanentDelegateFromTokenInfo(tokenInfo, mintExtensions, tokenProgram);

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
          permanentDelegate,
          tokenProgram,
          top10Share
        }
      };
    }
  };
}
