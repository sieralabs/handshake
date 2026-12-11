import type { SendStage } from './solana/send-flow';

export const PRESETS = [
  { label: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', caution: false },
  { label: 'wSOL', mint: 'So11111111111111111111111111111111111111112', caution: false },
  { label: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', caution: false },
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', caution: false },
  { label: 'Test Unverified', mint: '11111111111111111111111111111111', caution: true },
  { label: 'Demo: known lookalike', mint: 'GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr', caution: true }
] as const;

export const SEND_STAGE_COPY: Record<SendStage, string> = {
  preparing: 'Checking mint and balance…',
  signing: 'Approve the transfer in your wallet…',
  submitting: 'Submitting to Solana…',
  confirming: 'Waiting for on-chain confirmation…'
};

export interface PricingTier {
  name: string;
  price: string;
  period: string;
  blurb: string;
  features: readonly string[];
  cta: { label: string; href: string };
  featured?: boolean;
}

export const PRICING: readonly PricingTier[] = [
  {
    name: 'Explorer',
    price: '$0',
    period: 'free forever',
    blurb: 'For individuals checking a token before a transfer.',
    features: [
      'Web Signal Card for any Solana mint',
      'Wallet-signed SPL sends with risk gate',
      'GET /api/signal/:mint, 30 requests per minute',
      'CoinGecko × Solana evidence, live'
    ],
    cta: { label: 'Start inspecting', href: '#check' }
  },
  {
    name: 'Pro',
    price: '$49',
    period: 'per month, billed monthly',
    blurb: 'For wallets, bots, and merchants screening transfers in-app.',
    features: [
      'Everything in Explorer',
      'Dedicated API key, 300 requests per minute',
      '100,000 Signal Card lookups per month',
      'Email support within 2 business days'
    ],
    cta: { label: 'Request Pro access', href: 'mailto:hello@sieralabs.com?subject=Handshake%20Pro' },
    featured: true
  },
  {
    name: 'Institutional',
    price: '$499',
    period: 'per month, billed monthly',
    blurb: 'For exchanges, custodians, and payment rails with compliance needs.',
    features: [
      'Everything in Pro',
      '1,500 requests per minute, 2,000,000 lookups per month',
      'Custom lookalike registry entries',
      'Priority support and integration review'
    ],
    cta: { label: 'Contact sales', href: 'mailto:hello@sieralabs.com?subject=Handshake%20Institutional' }
  }
];

export const FAQS = [
  {
    q: 'What does Handshake verify?',
    a: 'Handshake compares a canonical Solana mint address across CoinGecko token/market data and Helius on-chain asset & authority checks before you sign.'
  },
  {
    q: 'Does Handshake create or sign a transaction?',
    a: 'Inspection is read-only. In Send mode Handshake builds an SPL transfer to the exact recipient you typed, and only your wallet can sign it; Handshake never holds keys. Caution or Unknown results require an explicit confirmation before the wallet is asked to sign. In Receive mode it formats a standard Solana Pay URI.'
  },
  {
    q: 'How are CoinGecko and Helius used?',
    a: 'CoinGecko provides live USD price, 24h change, market cap, volume, 7-day price history, and on-chain holder distribution. Helius provides on-chain mint/freeze authority status, supply, decimals, and largest-account concentration. When neither returns holder data, the card says so.'
  },
  {
    q: 'What does Unknown mean?',
    a: 'The available evidence was incomplete or a provider could not verify the mint. Unknown is never an approval to proceed.'
  },
  {
    q: 'Can wallets and teams integrate Handshake?',
    a: 'Yes. Wallets, merchants, and token communities can integrate the Signal Card API or reach us at hello@sieralabs.com and GitHub.'
  }
] as const;

export const RECENT_STORAGE_KEY = 'handshake.recent.mints.v1';
export const PENDING_SEND_STORAGE_KEY = 'handshake.pending.send.v1';
export const SELECTED_RPC_PERMANENT_DELEGATE_WARNING =
  'The selected network reports a permanent delegate that can transfer or burn holder tokens.';
