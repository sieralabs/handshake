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

export interface WatchlistToken {
  mint: string;
  symbol: string;
  name: string;
  logoUrl?: string;
  badge: string;
  category: 'genuine' | 'caution' | 'lookalike';
  authorities: string;
  verdictLabel: string;
  expectedScore: number | null;
  scoreNote: string;
  ruleSummary: string;
}

export const WATCHLIST_TOKENS: readonly WatchlistToken[] = [
  {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    logoUrl: '/tokens/bonk.jpg',
    badge: 'canonical',
    category: 'genuine',
    authorities: 'Mint & Freeze revoked',
    verdictLabel: 'Genuine',
    expectedScore: 100,
    scoreNote: 'Full CoinGecko + Solana parity',
    ruleSummary: 'Fixed supply, zero freeze control, canonical CoinGecko Solana match.'
  },
  {
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'wSOL',
    name: 'Wrapped SOL',
    logoUrl: '/tokens/sol.png',
    badge: 'symbol mismatch',
    category: 'caution',
    authorities: 'SOL vs WSOL (-25)',
    verdictLabel: 'Caution',
    expectedScore: 75,
    scoreNote: 'On-chain SOL vs CoinGecko WSOL',
    ruleSummary: 'Canonical So111…112 wrapped SOL mint; scores 75 Caution due to on-chain SOL vs CoinGecko WSOL symbol mismatch.'
  },
  {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
    logoUrl: '/tokens/jup.png',
    badge: 'canonical',
    category: 'genuine',
    authorities: 'Mint & Freeze revoked',
    verdictLabel: 'Genuine',
    expectedScore: 100,
    scoreNote: 'Revoked authorities',
    ruleSummary: 'Cross-checked via CoinGecko contract lookup and Solana authority metadata.'
  },
  {
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
    name: 'USD Coin',
    logoUrl: '/tokens/usdc.png',
    badge: 'issuer guard',
    category: 'caution',
    authorities: 'Auth 0/60 pts · Mint & Freeze (-60)',
    verdictLabel: 'Caution',
    expectedScore: 40,
    scoreNote: 'Issuer authority deduction (0/60 auth pts)',
    ruleSummary: 'Authentic Circle mint; active Mint (-30) & Freeze (-30) keys leave 0/60 authority points and trigger Caution.'
  },
  {
    mint: 'GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr',
    symbol: 'N0AF',
    name: 'N0AF Lookalike',
    badge: 'registry block',
    category: 'lookalike',
    authorities: 'Spoof lock · 0/40 market pts',
    verdictLabel: 'Lookalike Risk',
    expectedScore: 60,
    scoreNote: 'No CoinGecko market + spoof override',
    ruleSummary: 'Listed in LookalikeRegistry; forced Lookalike Risk block regardless of 60/100 raw RPC score (0/40 market pts).'
  },
  {
    mint: '11111111111111111111111111111111',
    symbol: 'UNV',
    name: 'Test Unverified',
    badge: 'fail-closed',
    category: 'caution',
    authorities: 'Missing market & metadata',
    verdictLabel: 'Unknown',
    expectedScore: null,
    scoreNote: 'Never treated as verified',
    ruleSummary: 'Incomplete provider evidence fails closed and prompts explicit review.'
  }
];

export interface VerificationRuleRow {
  signal: string;
  condition: string;
  impact: string;
  guardAction: string;
  statusTag: 'verified' | 'caution' | 'blocked';
}

export const VERIFICATION_RULES: readonly VerificationRuleRow[] = [
  {
    signal: 'Canonical & Revoked Authorities',
    condition: 'mintAuthority === null && freezeAuthority === null across Solana on-chain state',
    impact: '100 · Genuine',
    guardAction: 'Clean pass — wallet signs immediately after byte verification',
    statusTag: 'verified'
  },
  {
    signal: 'Active Mint Authority',
    condition: 'Issuer key can mint unbacked supply post-issuance',
    impact: '-30 pts · Caution',
    guardAction: 'Mandatory checkbox acknowledgement before Sign & Send',
    statusTag: 'caution'
  },
  {
    signal: 'Active Freeze Authority',
    condition: 'Authority key can freeze recipient or holder token accounts',
    impact: '-30 pts · Caution',
    guardAction: 'Mandatory checkbox acknowledgement before Sign & Send',
    statusTag: 'caution'
  },
  {
    signal: 'Lookalike Impersonation Registry',
    condition: 'Matches known spoofed mint in Handshake LookalikeRegistry',
    impact: 'LookalikeRisk · Critical',
    guardAction: 'Explicit lookalike risk lock; requires conscious manual override',
    statusTag: 'blocked'
  },
  {
    signal: 'Token-2022 Dangerous Extensions',
    condition: 'Live RPC read detects permanentDelegate or scaledUiAmountConfig',
    impact: 'Fail-Closed Gate / Refusal',
    guardAction: 'Refuses scaled UI amounts; gates permanentDelegate pre-signature',
    statusTag: 'blocked'
  },
  {
    signal: 'Byte-Exact Message Verification',
    condition: 'verifyPreparedTransactionMessage matches compiled SPL transfer bytes',
    impact: 'Pre-Sign Integrity',
    guardAction: 'Aborts wallet signature prompt on any single-byte mismatch',
    statusTag: 'verified'
  }
];

export interface EcosystemSurface {
  step: string;
  title: string;
  subtitle: string;
  endpoints: readonly string[];
  detail: string;
  badge: string;
}

export const ECOSYSTEM_SURFACES: readonly EcosystemSurface[] = [
  {
    step: '01 · MARKET & HOLDERS',
    title: 'CoinGecko Solana Data Layer',
    subtitle: 'Price, 7-day trend, market cap, volume & holder fallback',
    endpoints: [
      'GET /coins/solana/contract/{mint}',
      'GET /coins/solana/contract/{mint}/market_chart',
      'GET /onchain/networks/solana/tokens/{mint}/info'
    ],
    detail:
      'Supplies live market credibility, 7-day price geometry, canonical symbol identity, and on-chain top-10 concentration when RPC limits occur.',
    badge: 'coingecko-api'
  },
  {
    step: '02 · SOLANA ON-CHAIN',
    title: 'Solana Authority & Settlement Verifier',
    subtitle: 'Mint/freeze authority extraction & Mainnet USDC billing',
    endpoints: ['Solana getAsset / Mint State', 'RPC getTokenLargestAccounts', 'RPC getTransaction (USDC settle)'],
    detail:
      'Queries real Solana mint & freeze authorities, decimals, supply, top-10 concentration, and verifies Mainnet USDC checkout signatures.',
    badge: 'solana-rpc'
  },
  {
    step: '03 · EXECUTION GUARDRAIL',
    title: 'Wallet Standard & Token-2022 Safety',
    subtitle: 'Zero-custody transfer builder & Ed25519 SIWS API auth',
    endpoints: [
      'verifyPreparedTransactionMessage()',
      'POST /api/auth/verify (Ed25519 SIWS)',
      'GET /api/signal/:mint (x-api-key metered)'
    ],
    detail:
      'Validates Token-2022 permanentDelegate and scaled UI extensions live before wallet signing, plus cryptographic wallet sessions on /dashboard.',
    badge: 'token-2022-guard'
  }
];

export interface RevenueStream {
  stream: string;
  model: string;
  title: string;
  summary: string;
  points: readonly string[];
  buyer: string;
}

export const REVENUE_STREAMS: readonly RevenueStream[] = [
  {
    stream: 'STREAM 01',
    model: 'Metered API',
    title: 'Developer & Bot Risk Screening',
    summary: 'Wallets, bots, and merchant backends query GET /api/signal/:mint as a deterministic pre-flight check.',
    points: [
      'Free Explorer tier (30 req/min) instant self-serve in Console',
      'Pro 14-day trial -> 10 USDC/mo · 300 req/min · 100k lookups',
      'Per-key SHA-256 metering with SQLite monthly quota accounting'
    ],
    buyer: 'Trading bots, Telegram terminals & commerce APIs'
  },
  {
    stream: 'STREAM 02',
    model: 'B2B Pre-Sign Guard',
    title: 'Wallet & Checkout Safety Rail',
    summary: 'Embed authority penalties, Token-2022 extension locks, and byte-exact transfer confirmation natively.',
    points: [
      'Blocks unverified scaledUiAmountConfig transfers by default',
      'Requires explicit risk confirmation for active Mint/Freeze keys',
      'Deterministic 5-state verdict engine safe for UI automation'
    ],
    buyer: 'Solana consumer wallets, dApps & payout rails'
  },
  {
    stream: 'STREAM 03',
    model: 'On-Chain Billing & Registry',
    title: 'Institutional Lookalike Protection',
    summary: 'High-volume API capacity paired with custom lookalike impersonation entries settled directly in Mainnet USDC.',
    points: [
      'Institutional tier · 50 USDC/mo · 1,500 req/min · 2M lookups',
      'Passwordless Ed25519 Sign-In With Solana wallet authentication',
      'Direct SPL Mainnet USDC checkout with on-chain memo verification'
    ],
    buyer: 'Custodians, payment processors & institutional desks'
  }
];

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
    price: '0 USDC',
    period: 'free forever w/ wallet auth',
    blurb: 'For individuals checking a token before a transfer.',
    features: [
      'Web Signal Card for any Solana mint',
      'Wallet-signed SPL sends with risk gate',
      'GET /api/signal/:mint · 30 req/min, 10,000 lookups/mo',
      'Free self-serve API keys in Console'
    ],
    cta: { label: 'Open Console · Free', href: '/dashboard?tier=explorer' }
  },
  {
    name: 'Pro',
    price: '10 USDC',
    period: 'per month, billed in USDC after 14-day trial',
    blurb: 'For wallets, bots, and merchants screening transfers in-app.',
    features: [
      'Everything in Explorer',
      'Dedicated API key, 300 requests per minute',
      '100,000 Signal Card lookups per month',
      '14-day free trial via Solana wallet auth'
    ],
    cta: { label: 'Start 14-day free trial', href: '/dashboard?tier=pro_trial' },
    featured: true
  },
  {
    name: 'Institutional',
    price: '50 USDC',
    period: 'per month, billed in Mainnet USDC',
    blurb: 'For exchanges, custodians, and payment rails with compliance needs.',
    features: [
      'Everything in Pro',
      '1,500 requests per minute, 2,000,000 lookups per month',
      'Instant Mainnet USDC activation',
      'Priority support and integration review'
    ],
    cta: { label: 'Upgrade with USDC', href: '/dashboard?tier=institutional' }
  }
];

export const FAQS = [
  {
    q: 'What does Handshake verify before I sign?',
    a: 'Handshake resolves the canonical Solana mint address, checks it against our known-lookalike registry, cross-checks CoinGecko market data and top holders, and verifies Solana on-chain mint/freeze authorities plus Token-2022 dangerous extensions.'
  },
  {
    q: 'Does Handshake create or sign a transaction?',
    a: 'Inspection is read-only. In Send mode Handshake builds an SPL transfer to the exact recipient you typed, compares every compiled message byte, and lets only your wallet sign it; Handshake never holds keys. Caution or Unknown results require an explicit confirmation before signing. In Receive mode it formats a standard Solana Pay URI.'
  },
  {
    q: 'How are CoinGecko API and Solana used?',
    a: 'CoinGecko provides live USD price, 24h change, market cap, volume, 7-day price history, and on-chain holder distribution fallback. Solana on-chain queries provide mint/freeze authority status, supply, decimals, Token-2022 extensions, Ed25519 SIWS login, and Mainnet USDC billing.'
  },
  {
    q: 'Why does genuine USDC show Caution · 40?',
    a: 'Even authentic tokens with legitimate centrally controlled authorities (like Circle USDC mint and freeze keys) incur -30 pts each because an issuer key retains freeze or mint power. Caution flags real authority capabilities accurately rather than guessing intent.'
  },
  {
    q: 'How do Developer Console login and USDC billing work?',
    a: 'The Developer Console (/dashboard) authenticates purely via cryptographic Ed25519 Sign-In With Solana messages — no passwords or email. You can generate Explorer or 14-day Pro Trial API keys immediately, and upgrade to Pro (10 USDC/mo) or Institutional (50 USDC/mo) via verified Mainnet SPL USDC settlement.'
  },
  {
    q: 'What does Unknown mean?',
    a: 'The available evidence was incomplete or a provider could not verify the mint. Handshake fails closed: Unknown is never an approval to proceed without explicit acknowledgment.'
  }
] as const;

export const RECENT_STORAGE_KEY = 'handshake.recent.mints.v1';
export const PENDING_SEND_STORAGE_KEY = 'handshake.pending.send.v1';
export const SELECTED_RPC_PERMANENT_DELEGATE_WARNING =
  'The selected network reports a permanent delegate that can transfer or burn holder tokens.';
