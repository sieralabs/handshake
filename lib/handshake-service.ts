export type VerificationStatus = 'NotConfigured' | 'Genuine' | 'LookalikeRisk' | 'Unknown';

export interface TokenVerificationRequest { address: string; network?: string; }
export interface TokenVerificationResult {
  status: VerificationStatus;
  message: string;
  tokenName?: string;
  symbol?: string;
  decimals?: number;
  checkedAt?: string;
  riskReasons?: string[];
  market?: { priceUsd?: number; change24h?: number; liquidityUsd?: number };
  onChain?: { summary?: string; owner?: string; mintAuthorityRevoked?: boolean };
}
export interface HandshakeService { verifyTokenAddress(request: TokenVerificationRequest): Promise<TokenVerificationResult>; }

/** Browser seam only: no credentials are read or sent from the client. */
export const handshakeService: HandshakeService = {
  async verifyTokenAddress(request) {
    const endpoint = process.env.NEXT_PUBLIC_HANDSHAKE_API_URL ?? `/api/signal/${encodeURIComponent(request.address)}`;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint, { headers: { accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) return { status: 'Unknown', message: 'Verification is temporarily unavailable. Please try again.' };
      const data = await response.json() as { status?: string; reasons?: string[]; checkedAt?: string; token?: Array<{ data?: Record<string, unknown> }>; market?: Array<{ data?: Record<string, unknown> }>; onchain?: Array<{ data?: Record<string, unknown> }> };
      const status = data.status === 'verified' ? 'Genuine' : data.status === 'caution' ? 'LookalikeRisk' : data.status === 'unknown' || data.status === 'error' ? 'Unknown' : null;
      if (!status) return { status: 'Unknown', message: 'The verification response did not include a supported signal.' };
      const tokenData = data.token?.find((item) => item.data)?.data ?? {};
      const marketData = data.market?.find((item) => item.data)?.data ?? {};
      const onchainData = data.onchain?.find((item) => item.data)?.data ?? {};
      const market = marketData.market_data as { current_price?: Record<string, number>; price_change_percentage_24h?: number } | undefined;
      return {
        status,
        message: data.reasons?.join(' ') ?? 'Verification completed.',
        tokenName: typeof tokenData.name === 'string' ? tokenData.name : undefined,
        symbol: typeof tokenData.symbol === 'string' ? tokenData.symbol : undefined,
        checkedAt: data.checkedAt,
        riskReasons: data.reasons,
        market: { priceUsd: market?.current_price?.usd, change24h: market?.price_change_percentage_24h },
        onChain: { summary: typeof onchainData.interface === 'string' ? onchainData.interface : undefined }
      };
    } catch { return { status: 'Unknown', message: 'Verification is temporarily unavailable. Please try again.' }; }
    finally { window.clearTimeout(timeout); }
  }
};
