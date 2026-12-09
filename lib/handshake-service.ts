export type VerificationStatus = 'NotConfigured' | 'Genuine' | 'LookalikeRisk' | 'Unknown';

export interface TokenVerificationRequest {
  address: string;
  network?: string;
}

export interface TokenVerificationResult {
  status: VerificationStatus;
  message: string;
  tokenName?: string;
  symbol?: string;
  decimals?: number;
}

/**
 * Stable seam for the API/Solana agent. Until a real provider is connected,
 * this intentionally returns an explicit non-result rather than guessing.
 */
export interface HandshakeService {
  verifyTokenAddress(request: TokenVerificationRequest): Promise<TokenVerificationResult>;
}

export const handshakeService: HandshakeService = {
  async verifyTokenAddress() {
    return {
      status: 'NotConfigured',
      message: 'No blockchain lookup has run. Connect a verification provider to check this address.'
    };
  }
};
