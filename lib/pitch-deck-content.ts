export interface PitchStatPill {
  label: string;
  value: string;
  tone?: 'ember' | 'sage' | 'clay' | 'neutral';
}

export interface PitchCardItem {
  kicker?: string;
  title: string;
  body: string;
  code?: string;
  badge?: string;
  tone?: 'ember' | 'sage' | 'clay' | 'neutral';
}

export interface PitchScoreRow {
  label: string;
  points: string;
  outcome: string;
  tone: 'sage' | 'ember' | 'clay';
}

export interface PitchCompareRow {
  capability: string;
  trackers: string;
  wallets: string;
  handshake: string;
}

export interface PitchBenchmarkChip {
  symbol: string;
  name: string;
  mintShort: string;
  scoreLabel: string;
  verdict: 'Genuine' | 'Caution' | 'Lookalike Risk';
  note: string;
  tone: 'sage' | 'ember' | 'clay';
}

export interface PitchSlideBase {
  id: string;
  number: string;
  navLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  speakerNote: string;
}

export type PitchSlide =
  | (PitchSlideBase & {
      layout: 'cover';
      badges: readonly string[];
      highlightScore: {
        tokenName: string;
        symbol: string;
        mintShort: string;
        score: number;
        verdict: string;
        checks: readonly string[];
      };
      ctaLinks: readonly { label: string; href: string; primary?: boolean }[];
    })
  | (PitchSlideBase & {
      layout: 'cards-3';
      cards: readonly PitchCardItem[];
      callout?: { label: string; text: string; tone?: 'clay' | 'ember' | 'sage' };
    })
  | (PitchSlideBase & {
      layout: 'scoring';
      weights: readonly PitchScoreRow[];
      benchmarks: readonly PitchBenchmarkChip[];
      formulaNote: string;
    })
  | (PitchSlideBase & {
      layout: 'grid-2x2';
      cards: readonly PitchCardItem[];
      bounds: readonly PitchStatPill[];
    })
  | (PitchSlideBase & {
      layout: 'api-terminal';
      steps: readonly PitchCardItem[];
      curlCommand: string;
      sampleJson: string;
    })
  | (PitchSlideBase & {
      layout: 'pricing-settlement';
      tiers: readonly {
        name: string;
        price: string;
        rpm: string;
        quota: string;
        note: string;
        featured?: boolean;
      }[];
      settlementSteps: readonly string[];
    })
  | (PitchSlideBase & {
      layout: 'moat-proof';
      rows: readonly PitchCompareRow[];
      proofMetrics: readonly PitchStatPill[];
    })
  | (PitchSlideBase & {
      layout: 'roadmap-cta';
      shipped: readonly PitchCardItem[];
      nextUp: readonly PitchCardItem[];
      actions: readonly { label: string; href: string; external?: boolean; primary?: boolean }[];
    });

export const PITCH_DECK_META = {
  product: 'Handshake by SIERA Labs',
  track: 'Superteam × CoinGecko Consumer Track',
  url: 'https://handshake.sieralabs.com',
  repoUrl: 'https://github.com/sieralabs/handshake',
  totalSlides: 10
} as const;

export const PITCH_SLIDES: readonly PitchSlide[] = [
  {
    id: 'cover',
    number: '01',
    navLabel: 'Cover',
    layout: 'cover',
    kicker: 'SIERA LABS · SUPERTEAM × COINGECKO CONSUMER TRACK',
    title: 'verify every solana mint before you sign.',
    subtitle:
      'Pre-sign token verification, CoinGecko market & holder context, Solana authority inspection, and byte-exact SPL transfer guards without custody.',
    badges: ['CoinGecko API + On-Chain', 'Solana Mainnet + Token-2022', 'Ed25519 SIWS + USDC Billing'],
    highlightScore: {
      tokenName: 'Bonk',
      symbol: '$BONK',
      mintShort: 'DezXAZ…pPB263',
      score: 100,
      verdict: 'Genuine Signal · 100/100',
      checks: [
        'Canonical CoinGecko Solana contract match (+40 market / +20 identity)',
        'Mint & Freeze authorities revoked on-chain (+40)',
        'Zero Token-2022 permanent delegate or scaled-UI traps'
      ]
    },
    ctaLinks: [
      { label: 'Inspect a Mint Live →', href: '/#check', primary: true },
      { label: 'Developer Console', href: '/dashboard' },
      { label: 'Architecture Deep-Dive', href: '/architecture' }
    ],
    speakerNote:
      'Open directly with the user pain: Solana transactions are irreversible. Handshake sits right before wallet signing—confirming canonical mint identity, authorities, and exact transaction bytes.'
  },
  {
    id: 'problem',
    number: '02',
    navLabel: 'Problem',
    layout: 'cards-3',
    kicker: '02 · THE PROBLEM',
    title: 'blind signing & lookalike mints leave zero undo button.',
    subtitle:
      'On Solana, visual metadata is free to spoof while wallet dialogs hide authority powers and Token-2022 hooks inside raw transaction bytes.',
    cards: [
      {
        kicker: 'TRAP 01',
        title: 'Impersonator Mints & Address Poisoning',
        body: 'Attackers deploy tokens copying canonical tickers and logos (like N0AF cloning NOAF) or plant visually similar Base58 addresses in wallet history.',
        code: 'GGfrNQ…oWEZr ≠ noafKh…H7MT',
        tone: 'clay'
      },
      {
        kicker: 'TRAP 02',
        title: 'Hidden Mint, Freeze & Permanent Delegate Keys',
        body: 'A token can look normal in a swap UI while still granting its issuer Mint, Freeze, or Token-2022 permanentDelegate power to drain or freeze balances.',
        code: 'Token-2022 permanentDelegate / scaledUiAmount',
        tone: 'ember'
      },
      {
        kicker: 'TRAP 03',
        title: 'Opaque Confirmation Screens',
        body: 'Consumers approve base64 payloads without verifying whether the compiled message actually transfers the intended mint to a real wallet—not an ATA or program.',
        code: 'Zero pre-sign byte check',
        tone: 'clay'
      }
    ],
    callout: {
      label: 'DESIGN RULE',
      text: 'Just like bank payee confirmation before a wire, Handshake intercepts at the exact pre-sign moment with plain risk evidence.',
      tone: 'ember'
    },
    speakerNote:
      'Keep the problem crisp and relatable: users compare Handshake to bank payee name confirmation—you verify the real identity and capabilities before approving.'
  },
  {
    id: 'solution',
    number: '03',
    navLabel: 'Solution',
    layout: 'cards-3',
    kicker: '03 · THE SOLUTION',
    title: 'three deterministic gates between mint input and wallet sign.',
    subtitle:
      'Paste any canonical Solana mint address. Handshake fuses independent market and chain facts fail-closed, then guards the compiled SPL instruction bytes.',
    cards: [
      {
        kicker: 'GATE 01 · INSPECT',
        title: 'Canonical Mint + Spoof Registry',
        body: 'Validates canonical 32–44 char Base58 via PublicKey.toBase58() and checks curated Chainabuse impersonation mappings before calling upstream APIs.',
        code: 'matchKnownLookalike(mint)',
        tone: 'ember'
      },
      {
        kicker: 'GATE 02 · SCORE FAIL-CLOSED',
        title: 'CoinGecko + Helius Dual Proof',
        body: 'Concurrently pulls CoinGecko contract telemetry + 7d sparkline and Helius/Solana mint & freeze state. Zero evidence returns Unknown—never a guessed pass.',
        code: 'buildSignalCard(mint, providers)',
        tone: 'sage'
      },
      {
        kicker: 'GATE 03 · BYTE-EXACT SEND',
        title: 'Token-2022 & Message Verification',
        body: 'Refuses scaledUiAmount mints, requires explicit checkbox consent on Caution/Unknown/delegate assets, and matches signed message bytes bit-for-bit.',
        code: 'verifyPreparedTransactionMessage()',
        tone: 'sage'
      }
    ],
    callout: {
      label: 'NON-CUSTODIAL GUARANTEE',
      text: 'Private keys never touch Handshake servers. All signing runs locally inside the user’s Wallet Standard extension.',
      tone: 'sage'
    },
    speakerNote:
      'Highlight the core UX rule: Handshake informs and gates without custody or censorship—Genuine mints reach 100/100 cleanly while risky assets require deliberate acknowledgment.'
  },
  {
    id: 'scoring',
    number: '04',
    navLabel: '100/100 Score',
    layout: 'scoring',
    kicker: '04 · DETERMINISTIC RISK ENGINE (lib/signal-card.ts)',
    title: 'calibrated 0–100 scoring that never guesses intent.',
    subtitle:
      'Every point comes from observable provider facts. Even genuine Circle USDC receives a transparent Caution score because active mint/freeze keys remain capability risks.',
    weights: [
      {
        label: 'CoinGecko Live Market + On-Chain Asset + Canonical Token Identity',
        points: '+40 / +40 / +20',
        outcome: '100 / 100 · Genuine (when ≥ 80 & zero overrides)',
        tone: 'sage'
      },
      {
        label: 'Active Mint Authority or Active Freeze Authority',
        points: '-30 pts each + Override',
        outcome: 'Forces Caution + mandatory checkbox ack',
        tone: 'ember'
      },
      {
        label: 'CoinGecko vs On-Chain Symbol Mismatch',
        points: '-25 pts',
        outcome: 'Drops 100 → 75 (< 80 threshold → Caution)',
        tone: 'ember'
      },
      {
        label: 'Known Lookalike Registry or Active Token-2022 Permanent Delegate',
        points: 'Hard Override',
        outcome: 'Forces Lookalike Risk / Caution lock pre-sign',
        tone: 'clay'
      },
      {
        label: 'Zero Provider Evidence Returned',
        points: 'Score = null',
        outcome: 'Fail-closed Unknown (never treated as verified)',
        tone: 'clay'
      }
    ],
    benchmarks: [
      {
        symbol: 'BONK',
        name: 'Bonk',
        mintShort: 'DezXAZ…pPB263',
        scoreLabel: '100 / 100',
        verdict: 'Genuine',
        note: 'Revoked Mint & Freeze + CoinGecko match',
        tone: 'sage'
      },
      {
        symbol: 'JUP',
        name: 'Jupiter',
        mintShort: 'JUPyiw…NsDvCN',
        scoreLabel: '100 / 100',
        verdict: 'Genuine',
        note: 'Revoked Mint & Freeze + full parity',
        tone: 'sage'
      },
      {
        symbol: 'wSOL',
        name: 'Wrapped SOL',
        mintShort: 'So1111…111112',
        scoreLabel: '75 / 100',
        verdict: 'Caution',
        note: 'On-chain SOL vs CoinGecko WSOL (-25)',
        tone: 'ember'
      },
      {
        symbol: 'USDC',
        name: 'USD Coin',
        mintShort: 'EPjFWd…yTDt1v',
        scoreLabel: '40 / 100',
        verdict: 'Caution',
        note: 'Authentic issuer: active Mint & Freeze (0/60 auth)',
        tone: 'ember'
      },
      {
        symbol: 'N0AF',
        name: 'N0AF Lookalike',
        mintShort: 'GGfrNQ…oWEZr',
        scoreLabel: '0/40 Mkt · Block',
        verdict: 'Lookalike Risk',
        note: 'Chainabuse lookalike override',
        tone: 'clay'
      }
    ],
    formulaNote:
      'UI pairs global Market Cap (All Chains) next to Total Supply (Solana) so scoped metrics never mislead judges or senders.',
    speakerNote:
      'Walk through BONK/JUP at 100/100 Genuine vs why USDC intentionally scores 40/100 Caution (active issuer Mint + Freeze = -60) while N0AF fails closed as Lookalike Risk.'
  },
  {
    id: 'coingecko',
    number: '05',
    navLabel: 'CoinGecko',
    layout: 'grid-2x2',
    kicker: '05 · HOW COINGECKO API IS USED',
    title: 'three live coingecko endpoints power market credibility.',
    subtitle:
      'Executed server-side via Promise.allSettled with bounded concurrency so upstream secrets never leak to the browser.',
    cards: [
      {
        kicker: 'ENDPOINT 01 · CONTRACT TELEMETRY',
        title: 'Solana Contract Lookup',
        body: 'Resolves canonical Solana mint identity, USD spot price, 24h percentage change, all-chain market cap, and 24h trading volume (+40 market +20 identity pts).',
        code: 'GET /coins/solana/contract/{mint}',
        tone: 'sage'
      },
      {
        kicker: 'ENDPOINT 02 · TREND GEOMETRY',
        title: '7-Day Market Chart Sparkline',
        body: 'Downsamples 7-day price series server-side into compact 25-point SVG sparklines (downsampleSparkline) directly inside every Signal Card.',
        code: 'GET /coins/solana/contract/{mint}/market_chart',
        tone: 'ember'
      },
      {
        kicker: 'ENDPOINT 03 · HOLDER FALLBACK',
        title: 'On-Chain Solana Token Info',
        body: 'Supplies Top-10 holder concentration share whenever primary Solana RPC largest-account reads are throttled, labeling provenance explicitly on screen.',
        code: 'GET /onchain/networks/solana/tokens/{mint}/info',
        tone: 'sage'
      },
      {
        kicker: 'SCOPED INTEGRITY · NO FABRICATION',
        title: 'Cross-Provider Drift Detection',
        body: 'Detects symbol divergence between CoinGecko registry metadata and on-chain state (e.g., WSOL vs SOL) and surfaces source provenance tags on every metric.',
        code: 'resolveTop10Share() + symbol check',
        tone: 'ember'
      }
    ],
    bounds: [
      { label: 'Upstream Timeout', value: '8,000 ms AbortSignal', tone: 'ember' },
      { label: 'Concurrency Cap', value: 'Max 8 parallel lookups', tone: 'neutral' },
      { label: 'Credential Scope', value: 'Server-only env keys', tone: 'sage' }
    ],
    speakerNote:
      'Directly answers the CoinGecko track prompt: all three endpoints run server-side with explicit fallback & UI provenance tags.'
  },
  {
    id: 'solana-security',
    number: '06',
    navLabel: 'Solana Guards',
    layout: 'grid-2x2',
    kicker: '06 · HOW SOLANA & TOKEN-2022 ARE USED',
    title: 'deep on-chain authority reads and byte-exact transfer safety.',
    subtitle:
      'Implemented across lib/solana/send-flow.ts and transfer.ts to block silent extension traps and client-side message mutation.',
    cards: [
      {
        kicker: 'GUARD 01 · RECIPIENT KIND',
        title: 'Blocks Invalid Destination Accounts',
        body: 'fetchRecipientAccountKind() inspects the target address on-chain before building instructions—rejecting sends aimed at Mint accounts, SPL ATAs, or executable programs.',
        code: 'fetchRecipientAccountKind(connection, recipient)',
        tone: 'sage'
      },
      {
        kicker: 'GUARD 02 · TOKEN-2022 SAFETY',
        title: 'Refuses Scaled UI & Gates Permanent Delegate',
        body: 'Hard-blocks Token-2022 scaledUiAmountConfig / interest-bearing mints outright, and forces an explicit sender checkbox if permanentDelegate is active or unconfirmed.',
        code: 'fetchMintInfo() + permanentDelegateFromTokenInfo()',
        tone: 'clay'
      },
      {
        kicker: 'GUARD 03 · MESSAGE PARITY',
        title: 'Bit-for-Bit Post-Sign Verification',
        body: 'verifyPreparedTransactionMessage() compares compiled transaction message bytes before and after Wallet Standard signing—aborting RPC broadcast on any mutation.',
        code: 'verifyPreparedTransactionMessage()',
        tone: 'ember'
      },
      {
        kicker: 'GUARD 04 · CONCURRENCY & RECEIPT',
        title: 'Web Locks + Pending Reconciliation',
        body: 'Browser Web Locks + handshake.pending.send.v1 local state prevent accidental double-sends across tabs while reconciling in-flight signatures safely.',
        code: 'handshake.pending.send.v1',
        tone: 'sage'
      }
    ],
    bounds: [
      { label: 'Wallet Integration', value: 'Wallet Standard (Solflare / Phantom)', tone: 'sage' },
      { label: 'Clusters', value: 'Mainnet + Devnet mismatch guard', tone: 'ember' },
      { label: 'Custody Model', value: 'Zero private keys held', tone: 'sage' }
    ],
    speakerNote:
      'Emphasize depth of Solana engineering: this goes way beyond a basic RPC balance check—Token-2022 scaled UI refusal, ATA-target blocking, and compiled message byte equality.'
  },
  {
    id: 'api-console',
    number: '07',
    navLabel: 'API & SIWS',
    layout: 'api-terminal',
    kicker: '07 · DEVELOPER CONSOLE & SIGNAL API (/dashboard)',
    title: 'passwordless ed25519 siws auth & one metered verification endpoint.',
    subtitle:
      'Wallets, bots, and commerce checkouts issue SHA-256 hashed API keys in under 15 seconds with zero email or passwords.',
    steps: [
      {
        kicker: 'STEP 01 · SIWS LOGIN',
        title: 'Ed25519 Challenge & Verify',
        body: 'Domain-bound nonce issued at POST /api/auth/challenge (handshake.sieralabs.com), signed in Solflare/Phantom, verified via Node crypto for HttpOnly sessions.',
        code: 'POST /api/auth/verify'
      },
      {
        kicker: 'STEP 02 · KEY MANAGEMENT',
        title: 'One-Time Key Reveal & Rotate',
        body: 'Keys are stored hashed (SHA-256) inside SQLite with instant per-key RPM caps, monthly lookup quotas, key rotation, and one-click revocation.',
        code: 'POST /api/keys · /api/keys/rotate'
      },
      {
        kicker: 'STEP 03 · INTEGRATE',
        title: 'Deterministic Pre-Flight JSON',
        body: 'Returns verdict status, 0–100 score, structured pass/warning checks, CoinGecko market payload, and authority flags with X-RateLimit headers.',
        code: 'GET /api/signal/:mint'
      }
    ],
    curlCommand: `curl -sS -H "x-api-key: $HS_KEY" \\
  https://handshake.sieralabs.com/api/signal/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`,
    sampleJson: `{
  "status": "verified",
  "score": 100,
  "confidence": 100,
  "freshness": "live",
  "sources": ["coingecko", "helius"],
  "checks": [
    { "code": "REVOKED_MINT_AUTHORITY", "severity": "positive" },
    { "code": "REVOKED_FREEZE_AUTHORITY", "severity": "positive" },
    { "code": "DISTRIBUTED_HOLDERS", "label": "Top-10 holders control 39.2%" }
  ]
}`,
    speakerNote:
      'Show how developer-ready Handshake already is: passwordless Solflare login on /dashboard mints real SHA-256 API keys that work immediately against /api/signal/:mint.'
  },
  {
    id: 'business-billing',
    number: '08',
    navLabel: 'USDC Billing',
    layout: 'pricing-settlement',
    kicker: '08 · BUSINESS MODEL & ON-CHAIN USDC SETTLEMENT',
    title: 'self-serve api tiers settled natively in mainnet spl usdc.',
    subtitle:
      'Free Explorer & 14-Day Pro Trial eliminate onboarding friction; paid scale unlocks directly on-chain with memo-verified USDC receipts.',
    tiers: [
      {
        name: 'Explorer',
        price: '0 USDC',
        rpm: '30 req / min',
        quota: '10,000 lookups / mo',
        note: 'Free forever via Ed25519 wallet auth + unlimited web UI Signal Cards'
      },
      {
        name: 'Pro',
        price: '10 USDC / mo',
        rpm: '300 req / min',
        quota: '100,000 lookups / mo',
        note: 'Instant 14-Day Free Trial in Console · ideal for trading bots & merchant APIs',
        featured: true
      },
      {
        name: 'Institutional',
        price: '50 USDC / mo',
        rpm: '1,500 req / min',
        quota: '2,000,000 lookups / mo',
        note: 'High-throughput desks, wallets & custom lookalike watchlist prioritization'
      }
    ],
    settlementSteps: [
      '01 · POST /api/billing/intent creates a time-bound Mainnet SPL USDC intent + memo handshake:<intent_id>.',
      '02 · User signs 10 or 50 USDC SPL transfer in their wallet straight to the Handshake treasury ATA.',
      '03 · verifyUsdcTransferOnChain() checks finalized balance delta by accountIndex, exact memo bytes, and single-use signature replay lock.'
    ],
    speakerNote:
      'No Stripe gatekeeping: revenue settles directly in Mainnet SPL USDC with strict server-side accountIndex delta + SPL Memo verification.'
  },
  {
    id: 'moat-proof',
    number: '09',
    navLabel: 'Moat & Proof',
    layout: 'moat-proof',
    kicker: '09 · COMPETITIVE MOAT & VERIFIED ENGINEERING',
    title: 'built and verified in production—not a slideware mockup.',
    subtitle:
      'Handshake combines pre-sign consumer UX, deterministic fail-closed rules, and metered API billing in one tested open-source codebase.',
    rows: [
      {
        capability: 'Mint & Lookalike Identity',
        trackers: 'Ticker search can return impersonators',
        wallets: 'Displays unverified metadata name/logo',
        handshake: 'Canonical Base58 + LookalikeRegistry override'
      },
      {
        capability: 'Authority & Token-2022 Checks',
        trackers: 'Separate tabs, rarely shown at transfer time',
        wallets: 'Muted or invisible before signing',
        handshake: 'Explicit -30/-60/delegate deductions & scaled-UI refusal'
      },
      {
        capability: 'Transaction Integrity',
        trackers: 'Read-only analytics',
        wallets: 'Prompts raw instructions blindly',
        handshake: 'verifyPreparedTransactionMessage() byte-for-bit check'
      },
      {
        capability: 'Developer API & Settlement',
        trackers: 'Closed rate limits or card billing',
        wallets: 'None',
        handshake: 'Ed25519 SIWS Console + SHA-256 metering + Mainnet USDC'
      }
    ],
    proofMetrics: [
      { label: 'Automated Unit & Smoke Suite', value: '81 Vitest + 8 Node Passing', tone: 'sage' },
      { label: 'Production Deployment', value: 'handshake.sieralabs.com Live', tone: 'ember' },
      { label: 'Interactive Surfaces', value: '/ · /architecture · /docs · /dashboard · /pitch', tone: 'neutral' },
      { label: 'Custody & Secrets', value: 'MIT Open Source · Zero Key Custody', tone: 'sage' }
    ],
    speakerNote:
      'Judges can verify every single claim in seconds: visit the live URL, inspect git repo, run npm test for 81 Vitest + 8 Node smoke checks.'
  },
  {
    id: 'roadmap-cta',
    number: '10',
    navLabel: 'Roadmap & CTA',
    layout: 'roadmap-cta',
    kicker: '10 · SHIPPED TODAY & NEXT MILESTONES',
    title: 'try handshake live—verify before you sign.',
    subtitle:
      'Production-ready pre-sign verification for consumers today, scaling into embeddable wallet guardrails across the Solana ecosystem.',
    shipped: [
      {
        kicker: 'LIVE NOW',
        title: 'Fail-Closed Signal Engine + Safe Send',
        body: 'Full Mint Inspector, BONK/USDC/wSOL/Lookalike benchmarks, Token-2022 extension guards, and Solflare/Phantom Wallet Standard integration.',
        tone: 'sage'
      },
      {
        kicker: 'LIVE NOW',
        title: 'Developer Console, Docs & Pitch Deck',
        body: 'Passwordless Ed25519 SIWS, Explorer/Pro Trial API key issuance, Mainnet USDC checkout verifier, interactive /docs, and /architecture.',
        tone: 'sage'
      }
    ],
    nextUp: [
      {
        kicker: 'NEXT PHASE',
        title: 'Expanded Community Lookalike Registry & Actions',
        body: 'Automated ingestion pipeline for verified phishing reports plus Solana Actions / Blinks pre-sign warning headers for social transfers.',
        tone: 'ember'
      },
      {
        kicker: 'NEXT PHASE',
        title: 'SDK & Real-Time Risk Webhooks',
        body: 'Drop-in TypeScript SDK wrapping verifyPreparedTransactionMessage() and webhook authority-change alerts for Pro & Institutional subscribers.',
        tone: 'ember'
      }
    ],
    actions: [
      { label: 'Launch Live Mint Inspector →', href: '/#check', primary: true },
      { label: 'Issue Free API Key (/dashboard)', href: '/dashboard' },
      { label: 'Read Interactive Docs', href: '/docs' },
      { label: 'Audit Code on GitHub ↗', href: 'https://github.com/sieralabs/handshake', external: true }
    ],
    speakerNote:
      'Close with clear calls to action for judges and wallet teams: inspect any mint live without wallet connection, claim a free API key with Solflare SIWS, and audit the MIT repo.'
  }
];
