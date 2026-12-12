import type { SignalCheck } from './signal-card';

export type VerificationStatus = 'NotConfigured' | 'Genuine' | 'Caution' | 'LookalikeRisk' | 'Unknown';

export interface TokenVerificationRequest {
  address: string;
  network?: string;
}

export interface TokenVerificationResult {
  status: VerificationStatus;
  message: string;
  tokenName?: string;
  symbol?: string;
  imageUrl?: string;
  coingeckoUrl?: string;
  decimals?: number;
  supplyUi?: number;
  checkedAt?: string;
  score?: number | null;
  confidence?: number | null;
  freshness?: 'live' | 'partial' | 'unavailable';
  sources?: string[];
  riskReasons?: string[];
  checks?: SignalCheck[];
  market?: {
    priceUsd?: number;
    change24h?: number;
    marketCapUsd?: number;
    volume24hUsd?: number;
    sparkline?: number[];
  };
  onChain?: {
    summary?: string;
    mintAuthority?: string | null;
    freezeAuthority?: string | null;
    top10Share?: number;
    top10Source?: 'helius' | 'coingecko';
    tokenProgram?: string;
    mintAuthorityRevoked?: boolean;
  };
}

function shareOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : undefined;
}

function top10From(
  onchainData: Record<string, unknown>,
  marketData: Record<string, unknown>
): { share: number; source: 'helius' | 'coingecko' } | undefined {
  const helius = shareOf(onchainData.top10Share);
  if (helius !== undefined) return { share: helius, source: 'helius' };
  const coingecko = shareOf((marketData.holders as Record<string, unknown> | undefined)?.top10Share);
  return coingecko !== undefined ? { share: coingecko, source: 'coingecko' } : undefined;
}

export interface HandshakeService {
  verifyTokenAddress(request: TokenVerificationRequest): Promise<TokenVerificationResult>;
}

/** Browser seam only: no credentials are read or sent from the client. */
export const handshakeService: HandshakeService = {
  async verifyTokenAddress(request) {
    const configuredEndpoint = process.env.NEXT_PUBLIC_HANDSHAKE_API_URL?.replace(/\/+$/, '');
    const endpoint = configuredEndpoint
      ? `${configuredEndpoint}/${encodeURIComponent(request.address)}`
      : `/api/signal/${encodeURIComponent(request.address)}`;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint, {
        headers: { accept: 'application/json' },
        signal: controller.signal
      });
      const data = (await response.json().catch(() => null)) as {
        status?: string;
        score?: number | null;
        confidence?: number | null;
        freshness?: 'live' | 'partial' | 'unavailable';
        sources?: string[];
        reasons?: string[];
        checks?: SignalCheck[];
        checkedAt?: string;
        error?: { code?: string; message?: string };
        token?: Array<{ source?: string; data?: Record<string, unknown> }>;
        market?: Array<{ source?: string; data?: Record<string, unknown> }>;
        onchain?: Array<{ source?: string; data?: Record<string, unknown> }>;
      } | null;

      if (!response.ok && (!data || data.status === undefined)) {
        return {
          status: 'Unknown',
          freshness: 'unavailable',
          message:
            data?.error?.message ??
            (response.status === 400
              ? 'Enter a canonical Solana mint address (32–44 Base58 characters).'
              : 'Verification is temporarily unavailable. Please try again.')
        };
      }

      if (!data) {
        return {
          status: 'Unknown',
          freshness: 'unavailable',
          message: 'Verification returned an empty response.'
        };
      }

      const status: VerificationStatus | null =
        data.status === 'verified'
          ? 'Genuine'
          : data.status === 'caution'
            ? data.checks?.some((check) => check.code === 'KNOWN_LOOKALIKE') || data.reasons?.some((reason) => reason.includes('known lookalike'))
              ? 'LookalikeRisk'
              : 'Caution'
            : data.status === 'unknown' || data.status === 'error'
              ? 'Unknown'
              : null;

      if (!status) {
        return {
          status: 'Unknown',
          freshness: 'unavailable',
          message: 'The verification response did not include a supported signal.'
        };
      }

      const cgToken = data.token?.find((item) => item.source === 'coingecko')?.data ?? {};
      const heliusToken = data.token?.find((item) => item.source === 'helius')?.data ?? {};
      const heliusMeta = (heliusToken.metadata as Record<string, unknown> | undefined) ?? {};
      const heliusLinks = (heliusToken.links as Record<string, unknown> | undefined) ?? {};
      const heliusFiles = Array.isArray(heliusToken.files)
        ? (heliusToken.files as Array<Record<string, unknown>>)
        : [];
      const cgImage = (cgToken.image as Record<string, unknown> | undefined) ?? {};

      const imageUrl =
        (typeof cgImage.small === 'string' && cgImage.small) ||
        (typeof cgImage.thumb === 'string' && cgImage.thumb) ||
        (typeof heliusLinks.image === 'string' && heliusLinks.image) ||
        (typeof heliusFiles[0]?.cdn_uri === 'string' && heliusFiles[0].cdn_uri) ||
        (typeof heliusFiles[0]?.uri === 'string' && heliusFiles[0].uri) ||
        undefined;

      const tokenName =
        (typeof heliusMeta.name === 'string' && heliusMeta.name) ||
        (typeof cgToken.name === 'string' && cgToken.name) ||
        undefined;
      const rawSymbol =
        (typeof heliusMeta.symbol === 'string' && heliusMeta.symbol) ||
        (typeof cgToken.symbol === 'string' && cgToken.symbol) ||
        undefined;
      const symbol = rawSymbol ? rawSymbol.toUpperCase() : undefined;

      const marketData = data.market?.find((item) => item.data)?.data ?? {};
      const md = marketData.market_data as
        | {
            current_price?: Record<string, number>;
            price_change_percentage_24h?: number;
            market_cap?: Record<string, number>;
            total_volume?: Record<string, number>;
          }
        | undefined;
      const priceUsd = typeof marketData.priceUsd === 'number' ? marketData.priceUsd : md?.current_price?.usd;
      const change24h = typeof marketData.change24h === 'number' ? marketData.change24h : md?.price_change_percentage_24h;
      const marketCapUsd = typeof marketData.marketCapUsd === 'number' ? marketData.marketCapUsd : md?.market_cap?.usd;
      const volume24hUsd = typeof marketData.volume24hUsd === 'number' ? marketData.volume24hUsd : md?.total_volume?.usd;
      const sparkline = Array.isArray(marketData.sparkline)
        ? (marketData.sparkline as unknown[]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
        : undefined;

      const onchainData = data.onchain?.find((item) => item.data)?.data ?? {};
      const holders = top10From(onchainData, marketData);
      const mintAuthority =
        typeof onchainData.mintAuthority === 'string'
          ? onchainData.mintAuthority
          : onchainData.mintAuthority === null
            ? null
            : undefined;
      const freezeAuthority =
        typeof onchainData.freezeAuthority === 'string'
          ? onchainData.freezeAuthority
          : onchainData.freezeAuthority === null
            ? null
            : undefined;

      return {
        status,
        message: data.reasons?.join(' ') ?? 'Verification completed.',
        tokenName,
        symbol,
        imageUrl,
        coingeckoUrl: typeof cgToken.coingeckoUrl === 'string' ? cgToken.coingeckoUrl : undefined,
        decimals: typeof onchainData.decimals === 'number' ? onchainData.decimals : undefined,
        supplyUi: typeof onchainData.supplyUi === 'number' ? onchainData.supplyUi : undefined,
        checkedAt: data.checkedAt,
        score: data.score ?? null,
        confidence: data.confidence ?? null,
        freshness: data.freshness,
        sources: data.sources,
        riskReasons: data.reasons,
        checks: Array.isArray(data.checks) ? data.checks : undefined,
        market: {
          priceUsd,
          change24h,
          marketCapUsd,
          volume24hUsd,
          sparkline
        },
        onChain: {
          summary: typeof onchainData.interface === 'string' ? onchainData.interface : undefined,
          mintAuthority,
          freezeAuthority,
          top10Share: holders?.share,
          top10Source: holders?.source,
          tokenProgram: typeof onchainData.tokenProgram === 'string' ? onchainData.tokenProgram : undefined,
          mintAuthorityRevoked: mintAuthority === null ? true : mintAuthority ? false : undefined
        }
      };
    } catch {
      return {
        status: 'Unknown',
        freshness: 'unavailable',
        message: 'Verification is temporarily unavailable. Please try again.'
      };
    } finally {
      window.clearTimeout(timeout);
    }
  }
};

export function isIssuerManagedCaution(result: TokenVerificationResult | null): boolean {
  if (!result || result.status !== 'Caution') return false;
  const hasFiniteMarket = typeof result.market?.priceUsd === 'number' && Number.isFinite(result.market.priceUsd);
  const activeMint = Boolean(result.onChain?.mintAuthority);
  const activeFreeze = Boolean(result.onChain?.freezeAuthority);
  const hasOtherWarningOrNegative = Boolean(
    result.checks?.some(
      (c) =>
        (c.severity === 'warning' || c.severity === 'negative') &&
        c.code !== 'ACTIVE_MINT_AUTHORITY' &&
        c.code !== 'ACTIVE_FREEZE_AUTHORITY'
    )
  );
  return activeMint && activeFreeze && hasFiniteMarket && !hasOtherWarningOrNegative;
}
