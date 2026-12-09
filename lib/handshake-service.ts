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
    const endpoint = process.env.NEXT_PUBLIC_HANDSHAKE_API_URL;
    if (!endpoint) return { status: 'NotConfigured', message: 'No blockchain lookup has run. Connect a verification provider to check this address.' };
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ address: request.address, network: request.network ?? 'solana' }), signal: controller.signal });
      if (!response.ok) return { status: 'Unknown', message: 'Verification is temporarily unavailable. Please try again.' };
      const data = await response.json() as Partial<TokenVerificationResult>;
      if (!data.status || !['Genuine', 'LookalikeRisk', 'Unknown'].includes(data.status)) return { status: 'Unknown', message: 'The verification response did not include a supported signal.' };
      return { ...data, status: data.status, message: data.message ?? 'Verification completed.', checkedAt: data.checkedAt ?? new Date().toISOString() };
    } catch { return { status: 'Unknown', message: 'Verification is temporarily unavailable. Please try again.' }; }
    finally { window.clearTimeout(timeout); }
  }
};
