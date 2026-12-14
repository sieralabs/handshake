export interface DocTable {
  headers: readonly string[];
  rows: readonly (readonly string[])[];
}

export interface DocCodeBlock {
  label: string;
  code: string;
}

export interface DocSection {
  id: string;
  group: 'OVERVIEW' | 'GETTING STARTED' | 'TRANSFERS' | 'BUILD & API' | 'LEGAL';
  title: string;
  kicker: string;
  lead: string;
  paragraphs?: readonly string[];
  bullets?: readonly { bold: string; text: string }[];
  table?: DocTable;
  codeBlocks?: readonly DocCodeBlock[];
  links?: readonly { label: string; href: string }[];
}

export const DOC_GROUPS: readonly DocSection['group'][] = [
  'OVERVIEW',
  'GETTING STARTED',
  'TRANSFERS',
  'BUILD & API',
  'LEGAL'
];

export const DOC_SECTIONS: readonly DocSection[] = [
  {
    id: 'what-is-handshake',
    group: 'OVERVIEW',
    title: 'What is handshake',
    kicker: 'DOCS · OVERVIEW',
    lead: 'Handshake verifies whether a Solana mint or transfer target is canonical, authority-safe, and free of copycat spoofs before your wallet signs.',
    paragraphs: [
      'Scam copycats clone popular token names, ticker symbols, and lookalike addresses. Meanwhile, Token-2022 mints with an active permanent delegate can transfer or burn tokens from holder accounts even after delivery.',
      'Handshake intercepts that pre-sign moment across CoinGecko market telemetry, Helius / Solana Mainnet RPC asset data, and a curated lookalike impersonation registry.'
    ],
    bullets: [
      {
        bold: 'Inspect any mint without connecting a wallet',
        text: 'Paste any 32–44 character canonical Solana mint address on the homepage (#check) to see a plain verdict, 0–100 score, authorities, Token Standard (SPL vs Token-2022), and live CoinGecko 7-day trend.'
      },
      {
        bold: 'Safe SPL & Token-2022 transfers',
        text: 'In Send mode, Handshake checks the recipient wallet is not a mint or program address, surfaces active risks for explicit confirmation, and verifies compiled transaction bytes byte-for-byte.'
      },
      {
        bold: 'Self-serve API & Mainnet USDC Console',
        text: 'Provision API keys passwordlessly with Ed25519 Sign-In With Solana on /dashboard, starting at 0 USDC Explorer or 10 USDC/mo Pro.'
      }
    ],
    links: [
      { label: 'Try Live Token Inspector', href: '/#check' },
      { label: 'Interactive Swagger UI (/api/docs)', href: '/api/docs' },
      { label: 'OpenAPI JSON (/api/docs/json)', href: '/api/docs/json' },
      { label: 'SDK & MCP Tutorial', href: '/sdk-mcp' },
      { label: 'Explore System Architecture', href: '/architecture' },
      { label: 'Open Developer Console', href: '/dashboard' }
    ]
  },
  {
    id: 'inspect-a-token',
    group: 'GETTING STARTED',
    title: 'Inspect a mint',
    kicker: 'GETTING STARTED · VERIFICATION',
    lead: 'Running a check is read-only, free on the web, and requires zero wallet signatures.',
    paragraphs: [
      'Every lookup validates the address format locally first (canonical Solana Base58 decoding via PublicKey) so malformed inputs fail immediately before calling /api/signal/:mint.',
      'Shareable inspection links (?mint=<address>) reload the same canonical check cleanly and preserve parameters across in-page anchor navigation.'
    ],
    bullets: [
      {
        bold: '01 · Paste mint or pick a benchmark',
        text: 'Paste a Solana token address or click a curated benchmark (BONK, wSOL, JUP, USDC, N0AF Lookalike, or Test Unverified).'
      },
      {
        bold: '02 · Read the plain Signal Report',
        text: 'Inspect Mint Authority, Freeze Authority, Token Standard (SPL Token vs Token-2022), Total Supply, Top-10 concentration (with source attribution via Solana RPC or CoinGecko), and 7-day market context.'
      },
      {
        bold: '03 · Proceed to Safe Send (optional)',
        text: 'Click "Proceed to Safe Send →" inside the Signal Report to carry the verified mint directly into Send mode.'
      }
    ]
  },
  {
    id: 'risks-and-scoring',
    group: 'GETTING STARTED',
    title: 'Risks & scoring rules',
    kicker: 'GETTING STARTED · DETERMINISM',
    lead: 'Handshake fails closed: incomplete upstream data results in Unknown rather than a passing badge, and every penalty uses deterministic deductions from 100.',
    table: {
      headers: ['Signal / Condition', 'Score Effect', 'Status & Gate Behavior'],
      rows: [
        ['Base Evidence (Market +40, On-chain +40, Identity +20)', 'Up to 100', 'Must reach score >= 80 with zero risk overrides for Genuine'],
        ['Active Mint Authority', '-30 pts', 'Forces Caution — requires explicit sender confirmation'],
        ['Active Freeze Authority', '-30 pts', 'Forces Caution — requires explicit sender confirmation'],
        ['CoinGecko vs On-Chain symbol mismatch', '-25 pts', 'Drops 100 -> 75 (<80 threshold, Caution — e.g. WSOL vs SOL)'],
        ['Known Lookalike Registry hit', 'Override', 'Forces Caution / LookalikeRisk regardless of numeric score'],
        ['Token-2022 permanentDelegate present / unknown', 'Override', 'Forces Caution — gated behind explicit warning checkbox'],
        ['Top-10 holder share > 50%', 'Warning', 'Flags CONCENTRATED_HOLDERS evidence row in Signal Report'],
        ['Token-2022 scaledUiAmount / interest-bearing', 'Blocked', 'Refused unconditionally in Safe Send flow before signing']
      ]
    },
    paragraphs: [
      'Even authentic centralized assets such as Circle USD Coin (USDC) score 40 (Caution) because active Mint and Freeze keys truly exist on-chain. Handshake surfaces capability rather than guessing issuer intent.'
    ]
  },
  {
    id: 'safe-spl-send',
    group: 'TRANSFERS',
    title: 'Safe SPL send',
    kicker: 'TRANSFERS · ZERO CUSTODY',
    lead: 'Handshake never holds private keys and never acts as a custodian. Your connected Solana wallet inspects and signs every transfer itself.',
    bullets: [
      {
        bold: 'Recipient address guard',
        text: 'Blocks accidental transfers to mint addresses, token accounts (ATAs), or executable program accounts.'
      },
      {
        bold: 'Token-2022 permanent delegate & scaled UI checks',
        text: 'Fetches authoritative mint extensions on the selected RPC cluster right before building the transaction, refusing scaled display amounts and requiring manual acknowledgment for permanent delegates.'
      },
      {
        bold: 'Exact-byte message verification',
        text: 'verifyPreparedTransactionMessage() compares compiled transaction message bytes returned by the wallet adapter bit-for-bit before broadcasting.'
      },
      {
        bold: 'Concurrent send lock & pending recovery',
        text: 'Uses browser Web Locks plus localStorage persistence (handshake.pending.send.v1) so multi-tab duplicate submissions are blocked until confirmation resolves.'
      }
    ]
  },
  {
    id: 'solana-pay-receive',
    group: 'TRANSFERS',
    title: 'Solana Pay receive',
    kicker: 'TRANSFERS · RECEIVE',
    lead: 'Switch to Receive mode in #check to generate a standard Solana Pay payment URI bound strictly to your verified mint and connected wallet address.',
    paragraphs: [
      'Before generating a link, Handshake enforces that the typed mint has completed verification and that any optional decimal amount passes strict finite validation (no comma-decimal ambiguity).'
    ]
  },
  {
    id: 'signal-api',
    group: 'BUILD & API',
    title: 'Signal API reference',
    kicker: 'BUILD & API · ENDPOINTS',
    lead: 'Integrate deterministic pre-sign token risk checks into trading bots, swap routers, or merchant checkouts using GET /api/signal/:mint.',
    codeBlocks: [
      {
        label: 'Public or Authenticated Request',
        code: `curl -s https://handshake.sieralabs.com/api/signal/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 \\
  -H "x-api-key: hs_live_..."`
      },
      {
        label: 'Response Headers & Payload Fields',
        code: `{
  "mint": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  "status": "verified",
  "score": 100,
  "confidence": 100,
  "freshness": "live",
  "sources": ["coingecko", "helius"],
  "checks": [
    { "code": "IDENTITY_PRESENT", "severity": "positive", "source": "coingecko" },
    { "code": "MARKET_ACTIVE", "severity": "positive", "source": "coingecko" }
  ]
}`
      }
    ],
    table: {
      headers: ['Tier', 'Price (USDC)', 'Rate Limit', 'Monthly Quota'],
      rows: [
        ['Explorer (self-serve)', '0 USDC', '30 req/min', '10,000 / month'],
        ['Pro 14-Day Trial', '0 USDC (14d)', '300 req/min', '100,000 / month'],
        ['Pro', '10 USDC / mo', '300 req/min', '100,000 / month'],
        ['Institutional', '50 USDC / mo', '1,500 req/min', '2,000,000 / month']
      ]
    },
    links: [
      { label: 'Open Swagger UI (/api/docs)', href: '/api/docs' },
      { label: 'Download OpenAPI JSON', href: '/api/docs/json' },
      { label: 'SDK + MCP Guide', href: '/sdk-mcp' }
    ]
  },
  {
    id: 'coingecko-and-solana',
    group: 'BUILD & API',
    title: 'CoinGecko & Solana telemetry',
    kicker: 'BUILD & API · DATA PIPELINE',
    lead: 'API keys stay strictly server-side inside Next.js Route Handlers. Browser requests never see COINGECKO_API_KEY or HELIUS_API_KEY.',
    table: {
      headers: ['Provider', 'Method / Endpoint', 'Extracted Evidence'],
      rows: [
        ['CoinGecko API', 'GET /coins/solana/contract/{mint}', 'Token name, symbol, logo, USD price, 24h change, market cap, volume'],
        ['CoinGecko API', 'GET /coins/solana/contract/{mint}/market_chart?days=7', '7-day USD time series downsampled cleanly to SVG sparkline'],
        ['CoinGecko API', 'GET /onchain/networks/solana/tokens/{mint}/info', 'Top-10 holder share fallback when RPC limits occur'],
        ['Solana / Helius RPC', 'getAsset & getTokenLargestAccounts', 'Mint/Freeze authority, Token-2022 permanentDelegate, supply, decimals, holders']
      ]
    },
    paragraphs: [
      'Each live lookup enforces an 8,000ms AbortSignal timeout and bounds concurrent lookups via MAX_ACTIVE_LOOKUPS before committing metered API key quota.'
    ]
  },
  {
    id: 'console-and-billing',
    group: 'BUILD & API',
    title: 'Console auth & USDC billing',
    kicker: 'BUILD & API · DEVELOPER CONSOLE',
    lead: 'Authenticate into /dashboard with a Solana wallet signature and settle upgrades directly on-chain in Mainnet SPL USDC.',
    codeBlocks: [
      {
        label: 'Auth, Key Management & Mainnet USDC Endpoints',
        code: `POST /api/auth/challenge   # Domain + nonce SIWS message
POST /api/auth/verify      # Ed25519 signature verification -> HttpOnly session
GET|POST|DELETE /api/keys  # Provision / list / revoke SHA-256 hashed keys
POST /api/keys/rotate      # Single-step key rotation (wallet quota preserved)
POST /api/billing/intent   # Creates pending intent w/ handshake:<intent_id> memo
POST /api/billing/confirm  # Verifies Mainnet USDC ATA delta & upgrades keys`
      }
    ],
    paragraphs: [
      'Upgrading from Pro to Institutional credits remaining unused Pro duration prorata on Mainnet confirmation. Downgrading while Institutional is active is disabled to protect remaining paid term.'
    ]
  },
  {
    id: 'legal-overview',
    group: 'LEGAL',
    title: 'Terms & privacy',
    kicker: 'LEGAL · POLICIES',
    lead: 'Handshake operates non-custodially and stores only the minimal state required to meter API keys and verify Mainnet USDC checkout receipts.',
    bullets: [
      {
        bold: 'Terms of Use (/terms)',
        text: 'Non-custodial scope, deterministic risk-engine boundaries (no financial guarantee), Mainnet USDC checkout rules, and MIT open-source status.'
      },
      {
        bold: 'Privacy Notice (/privacy)',
        text: 'Exact SQLite tables, server-side rate-limit windows, external CoinGecko/Solana RPC queries, and browser localStorage keys.'
      }
    ],
    links: [
      { label: 'Read Terms of Use', href: '/terms' },
      { label: 'Read Privacy Notice', href: '/privacy' }
    ]
  }
];
