https://github.com/user-attachments/assets/53691eea-6d93-4729-9f35-38db9a93859f
<p align="center">Also on YouTube: <a href="https://youtu.be/7vUm_bILFPs">https://youtu.be/7vUm_bILFPs</a></p>

<div align="center">

<h1>Handshake</h1>

<p><strong>Pre-sign token trust intelligence for Solana — calibrated risk signals, CoinGecko market context, Solana on-chain authority checks, and exact-byte SPL transfer guards before your wallet prompts to sign.</strong></p>

<p>
  <a href="https://handshake.sieralabs.com"><img src="https://img.shields.io/badge/Live_App-handshake.sieralabs.com-ff9640?style=for-the-badge" alt="Live App" /></a>
  <a href="https://handshake.sieralabs.com/docs"><img src="https://img.shields.io/badge/Docs-Technical_Handbook-3178c6?style=for-the-badge" alt="Technical Docs Handbook" /></a>
  <a href="https://handshake.sieralabs.com/api/docs"><img src="https://img.shields.io/badge/API_Docs-OpenAPI_3.0.3-10b981?style=for-the-badge" alt="OpenAPI / Swagger 3.0.3 UI" /></a>
  <a href="https://handshake.sieralabs.com/pitch"><img src="https://img.shields.io/badge/Pitch_Deck-10_Slides-ff9640?style=for-the-badge" alt="10-Slide Pitch Deck" /></a>
  <a href="https://handshake.sieralabs.com/dashboard"><img src="https://img.shields.io/badge/Console-SIWS_%2B_USDC_Billing-9945FF?style=for-the-badge" alt="Developer Console" /></a>
  <a href="https://handshake.sieralabs.com/api/health"><img src="https://img.shields.io/badge/API_Health-Live_JSON-8fbf8f?style=for-the-badge" alt="API Health" /></a>
</p>

<p>
  <a href="https://www.coingecko.com/en/api"><img src="https://img.shields.io/badge/Data-CoinGecko_API-8DC63F?style=flat-square&logo=coingecko&logoColor=white" alt="CoinGecko API" /></a>
  <a href="https://solana.com"><img src="https://img.shields.io/badge/Solana-Mainnet_USDC_%2B_SPL_Token--2022-9945FF?style=flat-square&logo=solana&logoColor=white" alt="Solana" /></a>
  <a href="https://superteam.fun"><img src="https://img.shields.io/badge/Track-Superteam_x_CoinGecko-ff9640?style=flat-square" alt="Superteam x CoinGecko Track" /></a>
  <a href="#verify--tests"><img src="https://img.shields.io/badge/Tests-82_Vitest_%2B_9_Node_%2B_11_SDK_Passing-10b981?style=flat-square" alt="Tests Passing" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16_+_TypeScript-3178c6?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  <a href="https://handshake.sieralabs.com">Live App</a> ·
  <a href="https://handshake.sieralabs.com/docs">Docs</a> ·
  <a href="https://handshake.sieralabs.com/api/docs">Swagger UI</a> ·
  <a href="https://handshake.sieralabs.com/api/docs/json">OpenAPI JSON</a> ·
  <a href="https://handshake.sieralabs.com/pitch">Pitch Deck</a> ·
  <a href="#why-handshake">Why Handshake</a> ·
  <a href="#how-coingecko-api-is-used">How CoinGecko API is used</a> ·
  <a href="#how-solana-is-used">How Solana is used</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#business-model--api-tiers">API &amp; Pricing</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#setup-from-zero">Setup from Zero</a>
</p>

</div>

---

> *"Paste any canonical Solana mint before tokens move. Handshake cross-checks exact-mint lookalike registries, CoinGecko market & holder context, and Helius authority state—then builds a byte-verified SPL transfer that refuses unacknowledged risks."*

Built by **SIERA Labs** for the **Superteam × CoinGecko Consumer Track**, **Handshake** pairs real-time CoinGecko market intelligence and Solana on-chain authority proofs with an exact-byte SPL / Token-2022 transfer guard, cryptographic Wallet Standard & Ed25519 SIWS authentication, and metered Mainnet USDC API billing.

| Verification Capability | DEX Screeners & Price Trackers | Standard Wallet Confirm Dialogs | Handshake (SIERA Labs) |
| :--- | :--- | :--- | :--- |
| **Mint & Lookalike Identity** | Ticker & symbol search can match impostors | Shows token name/logo often spoofed in metadata | **Exact Base58 mint check** + known-lookalike registry match (`LookalikeRisk`) |
| **Authority Risk Scoring** | Rarely highlighted inline during swaps | Hides or buries Mint / Freeze authority flags | **Deterministic scoring** — active Mint or Freeze authority cuts score (`-30` each) & triggers `Caution` |
| **Token-2022 Extension Guards** | No transfer-time extension check | Silently signs dangerous extension transfers | **Explicit refusal** on scaled UI amounts, interest-bearing tokens & unacknowledged permanent delegates |
| **Transaction Byte Integrity** | Read-only charts only | Wallet extensions can rewrite instructions | **Byte-for-byte signed-message check** before RPC broadcast |
| **Developer & Bot Access** | Scraped or single-tenant limits | None | **Dedicated `/dashboard` SIWS Console**, SQLite usage metering & Mainnet USDC billing |

---

## Live Surfaces

| Surface | URL | Purpose |
| :--- | :--- | :--- |
| **Token Inspector & Safe Send** | [handshake.sieralabs.com](https://handshake.sieralabs.com) | Live Signal Card scoring, 7-day CoinGecko trend, authority checks, exact-byte SPL transfer guard & API tiers |
| **Technical Docs Handbook (`/docs`)** | [handshake.sieralabs.com/docs](https://handshake.sieralabs.com/docs) | Interactive handbook covering mint inspection, scoring rules, Safe SPL send, Solana Pay, Signal API & USDC billing |
| **OpenAPI / Swagger 3.0.3 UI (`/api/docs`)** | [handshake.sieralabs.com/api/docs](https://handshake.sieralabs.com/api/docs) | Interactive OpenAPI 3.0.3 Swagger UI for inspecting Handshake API endpoints and schemas |
| **OpenAPI 3.0.3 JSON Spec (`/api/docs/json`)** | [handshake.sieralabs.com/api/docs/json](https://handshake.sieralabs.com/api/docs/json) | Machine-readable OpenAPI 3.0.3 JSON specification |
| **10-Slide Pitch Deck (`/pitch`)** | [handshake.sieralabs.com/pitch](https://handshake.sieralabs.com/pitch) | Interactive 10-slide product, architecture, and business-model pitch deck |
| **Architecture & Rules (`/architecture`)** | [handshake.sieralabs.com/architecture](https://handshake.sieralabs.com/architecture) | Dedicated breakdown of CoinGecko endpoints, Solana on-chain guards, deterministic deductions & FAQ |
| **Developer Console (`/dashboard`)** | [handshake.sieralabs.com/dashboard](https://handshake.sieralabs.com/dashboard) | Passwordless Ed25519 SIWS login (Solflare / Phantom), self-serve keys, live API tester & Mainnet USDC checkout |
| **Signal Verification API** | [handshake.sieralabs.com/api/signal/:mint](https://handshake.sieralabs.com/api/signal/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263) | Public (`30 RPM`) and API-key metered (`30–1,500 RPM`) JSON risk payload with rate-limit headers |
| **Live Service Health** | [handshake.sieralabs.com/api/health](https://handshake.sieralabs.com/api/health) | Provider-independent liveness & version probe |

---

## Why Handshake

- **The Sender & Integrator Problem:** On Solana, an impersonator token can copy any name, ticker, or logo while sitting on a completely different mint address. Meanwhile, legitimate issuers or rug-capable launches may retain active Mint, Freeze, or Token-2022 Permanent Delegate authorities that a wallet's basic confirm screen does not explain clearly before an irreversible transfer.
- **Fail-Closed Risk States:** `/api/signal/:mint` returns structured verification statuses (`verified`, `caution`, `unknown`, `error`), which the browser interface ([`lib/handshake-service.ts`](lib/handshake-service.ts)) maps to explicit five-state UI verdicts (`Genuine`, `Caution`, `LookalikeRisk`, `Unknown`, `NotConfigured`) without ever fabricating healthy results when providers are unavailable.
- **Confirmed Warning Gate Without Censorship:** Any transfer of a non-Genuine token (or any devnet send, since Signal Cards score mainnet assets) displays its specific risk reasons and requires explicit sender confirmation (`I reviewed these warnings and still want to send this token.`) before requesting a wallet signature.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/01-hero-signal-engine.png"><img src="docs/screenshots/01-hero-signal-engine.png" alt="Handshake Hero and Signal Card Engine" /></a>
      <br /><sub><strong>1. Pre-Sign Trust Landing &amp; Engine Preview</strong> — Instant overview of the <code>Genuine</code>, <code>Caution</code>, and <code>Lookalike Risk</code> scoring rules backed by <code>GET /api/signal/:mint</code>.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/02-live-signal-card.png"><img src="docs/screenshots/02-live-signal-card.png" alt="Live Signal Card and Safe SPL Send" /></a>
      <br /><sub><strong>2. Live Token Signal Report &amp; Safe Send</strong> — Real-time CoinGecko USD metrics, 7-day sparkline, top-10 holder bar, Helius authority checks &amp; exact-byte SPL transfer form.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/03-pricing-tiers.png"><img src="docs/screenshots/03-pricing-tiers.png" alt="API Pricing Tiers and CoinGecko × Helius Provenance" /></a>
      <br /><sub><strong>3. Provenance &amp; API Access Tiers</strong> — Clear self-serve entry from Explorer (<code>0 USDC</code>) and 14-day Pro Trial (<code>0 USDC</code>) to Pro (<code>10 USDC</code>) and Institutional (<code>50 USDC</code>).</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/04-developer-console.png"><img src="docs/screenshots/04-developer-console.png" alt="Solflare Ed25519 SIWS Developer Console" /></a>
      <br /><sub><strong>4. Developer Console &amp; Mainnet USDC Billing</strong> — Ed25519 wallet authentication, one-time key reveal, monthly request telemetry &amp; interactive Signal API tester.</sub>
    </td>
  </tr>
</table>

---

## How CoinGecko API is used

Handshake queries CoinGecko strictly from server-side Route Handlers ([`lib/signal-card.ts`](lib/signal-card.ts), [`server/lib/api/coingecko.ts`](server/lib/api/coingecko.ts)), keeping `COINGECKO_API_KEY` out of browser bundles and mapping upstream errors/timeouts into structured Signal Card statuses:

| Pipeline Stage | CoinGecko Endpoint | Purpose & Module |
| :--- | :--- | :--- |
| **1. Solana Contract Market & Identity** | `GET /coins/solana/contract/{mint}` | Resolves token name, symbol, logo image, CoinGecko URL, live USD price, 24h change, market cap, and 24h volume (`createDefaultSignalProviders`). |
| **2. 7-Day Historical Sparkline** | `GET /coins/solana/contract/{mint}/market_chart?vs_currency=usd&days=7` | Fetches 7-day USD price series downsampled cleanly into an inline SVG trend chart (`downsampleSparkline`). |
| **3. Top-10 Holder Fallback** | `GET /onchain/networks/solana/tokens/{mint}/info` | Supplies on-chain Top-10 holder concentration (`parseCoinGeckoHolders`) as fallback when Helius holder data is unavailable. |
| **4. Plan & Timeout Guardrails** | `x-cg-demo-api-key` / `x-cg-pro-api-key` | Enforces canonical mint validation before egress, applies demo/pro API-key headers, and caps live `GET /api/signal/:mint` provider fetches at a fixed 8-second `AbortSignal.timeout(8_000)` budget (while shared `server/lib/api/client.ts` helpers read `API_TIMEOUT_MS`). |

---

## How Solana is used

Solana powers authentication, on-chain asset verification, byte-verified transaction execution, and USDC SaaS settlement:

1. **Ed25519 Sign-In With Solana & Mainnet USDC Billing ([`server/lib/billing/`](server/lib/billing/keystore.ts), [`lib/solana/usdc-checkout.ts`](lib/solana/usdc-checkout.ts)):**
   - **Zero-Password Wallet Sessions:** Developers authenticate in `/dashboard` by signing a domain- and nonce-bound SIWS challenge verified server-side via Node Ed25519 crypto ([`server/lib/billing/ed25519.ts`](server/lib/billing/ed25519.ts)).
   - **Mainnet-Beta SPL USDC Checkout:** Upgrades build a client-signed Solana Mainnet transfer (`CreateAssociatedTokenAccountIdempotent` + `TransferChecked` + `Memo`) for **Mainnet USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`)** bound to a unique `handshake:<intent_id>` memo.
   - **Strict On-Chain Receipt Verification:** [`verifyUsdcTransferOnChain`](server/lib/billing/usdc-verify.ts) confirms signer ownership, exact memo match, and net treasury ATA balance delta by `accountIndex` (supporting off-curve PDA treasuries and single-use signature replay protection).

2. **Solana On-Chain Authority & Holder Evidence ([`lib/signal-card.ts`](lib/signal-card.ts)):**
   - Queries Solana asset metadata and largest token accounts (`getAsset`, `getTokenLargestAccounts`) to determine whether Mint Authority and Freeze Authority are active or revoked, compute Top-10 holder concentration, and cross-check the curated lookalike registry ([`docs/lookalike-registry-sources.md`](docs/lookalike-registry-sources.md)).

3. **Exact-Byte SPL / Token-2022 Transfer Guard ([`lib/solana/send-flow.ts`](lib/solana/send-flow.ts), [`lib/solana/transfer.ts`](lib/solana/transfer.ts)):**
   - Connects explicitly via Wallet Standard ([`lib/solana/wallet.ts`](lib/solana/wallet.ts)), supports SPL Token and Token-2022 (`transferChecked`), refuses scaled/interest-bearing display mints and non-wallet recipients (mints/ATAs/programs), surfaces active Token-2022 `permanentDelegate` extensions for explicit confirmation, verifies the signed message matches the built transaction **byte-for-byte** before submission, and prevents duplicate sends with Web Locks + persisted pending reconciliation.

4. **Solana Pay Request Generation ([`lib/solana/pay.ts`](lib/solana/pay.ts)):**
   - Generates canonical `solana:` payment URIs in `Receive` mode bound strictly to verified mint and wallet inputs.

---

## Business Model & API Tiers

Public interactive inspection on `/` acts as an open trust wedge; trading bots, wallet frontends, and payment teams provision metered API keys via **`/dashboard`**:

| Tier | Price | Rate Limit | Monthly Quota | Activation Method |
| :--- | :--- | :--- | :--- | :--- |
| **Explorer (`explorer`)** | `0 USDC` (Free) | `30 RPM` | `10,000 / month` | Instant self-serve key via Solflare/Phantom SIWS |
| **Pro 14-Day Trial (`pro_trial`)** | `0 USDC` (14 days) | `300 RPM` | `100,000 / month` | One-time instant wallet-gated trial in `/dashboard` |
| **Pro (`pro`)** | `10 USDC / mo` | `300 RPM` | `100,000 / month` | Mainnet USDC transfer (auto-upgrades active wallet keys) |
| **Institutional (`institutional`)** | `50 USDC / mo` | `1,500 RPM` | `2,000,000 / month` | Mainnet USDC transfer (blocks lower-tier downgrades until term ends) |

> **Per-Wallet Metering & Capacity Protection:** API key rate limits and monthly quotas are enforced **per wallet** (`wallet_usage_monthly`) across key rotations, expired keys cannot be rotated (`409 api_key_expired`), and `GET /api/signal/:mint` checks `MAX_ACTIVE_LOOKUPS` capacity **before** committing quota.

### Quick API Usage

```bash
# Public liveness probe
curl -sS "https://handshake.sieralabs.com/api/health"

# Inspect a Solana mint with your API key (returns x-handshake-tier, x-ratelimit-limit, x-quota-remaining)
curl -sS -i -H "X-API-Key: hs_live_YOUR_KEY" \
  "https://handshake.sieralabs.com/api/signal/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
```

---

## TypeScript SDK & MCP Server

- [`sdk/`](sdk/) (`@sieralabshandshake/sdk`) — typed TypeScript client published on npm for the verified public API endpoints (`GET /api/health` and `GET /api/signal/:mint`), with mock-HTTP tests.
- [`mcp/`](mcp/) (`@sieralabshandshake/mcp`) — stdio MCP server published on npm exposing those endpoints as MCP tools, with an `npx` client configuration snippet.

Both packages build from the repository root with `npm install && npm run build:packages`. Wallet-authenticated billing, key-management, and transaction endpoints are intentionally outside the SDK and MCP surfaces.

---

## SDK + MCP Tutorial

### 1. Install and build

Install the published SDK directly from npm:

```bash
npm install @sieralabshandshake/sdk
```

Or clone the repository and build both workspace packages from source:

```bash
git clone https://github.com/sieralabs/handshake.git
cd handshake
npm install
npm run build:packages
```

### 2. SDK quickstart

Save this as `quickstart.mjs`, then run `node quickstart.mjs`:

```js
import { HandshakeClient } from "@sieralabshandshake/sdk";

const client = new HandshakeClient();

const health = await client.health();
console.log(`${health.service}: ${health.status}`);

const signal = await client.signal("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
console.log(`${signal.mint}: ${signal.status}, score ${signal.score}`);
```

The example uses the live public API by default. Pass `new HandshakeClient({ apiKey: "hs_live_YOUR_KEY" })` only if you have a metered key; do not commit real keys.

### 3. Run the MCP server

Run the published `@sieralabshandshake/mcp` server over stdio via `npx`:

```bash
npx -y @sieralabshandshake/mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "handshake": {
      "command": "npx",
      "args": ["-y", "@sieralabshandshake/mcp"],
      "env": {
        "HANDSHAKE_BASE_URL": "https://handshake.sieralabs.com"
      }
    }
  }
}
```

Or run from a local source build (`npm install && npm run build:packages`, then `node mcp/dist/index.js`).

`HANDSHAKE_BASE_URL` is optional because it defaults to the live service. Add `"HANDSHAKE_API_KEY": "hs_live_YOUR_KEY"` to `env` only when using a real metered key.

### 4. MCP tools

| Tool | Description |
| --- | --- |
| `handshake_health` | Get Handshake service liveness, version, and timestamp. |
| `handshake_signal` | Get the pre-sign risk signal for a canonical Solana token mint, including status, score, checks, provider evidence, freshness, and errors. |

---

## Architecture

```text
handshake/
├── app/
│   ├── page.tsx                        # Main Signal Card Inspector & Safe Send client shell
│   ├── dashboard/page.tsx              # Separate Developer Console route
│   └── api/
│       ├── health/route.ts             # Provider-independent health probe
│       ├── signal/[mint]/route.ts      # Canonical mint lookup + per-wallet / per-IP metering
│       ├── auth/{challenge,verify,session}/route.ts   # Ed25519 SIWS challenge & session cookies
│       ├── keys/{route.ts,rotate/route.ts}           # Key issuance, rotation & revocation
│       └── billing/{intent,cancel,confirm}/route.ts  # Mainnet USDC checkout lifecycle
├── components/
│   ├── navbar/                         # Sticky blurred header & Wallet Standard connector
│   ├── hero/                           # Tier-1 editorial hero & 3-state Signal Card Engine preview
│   ├── workspace/                      # Send/Receive builder, Signal Report card, sparkline & checks
│   ├── pricing/                        # CoinGecko × Helius provenance & tiered API cards
│   ├── faq-footer/                     # Open-source verification CTA, FAQ accordion & footer
│   └── dashboard/                      # Solflare SIWS console, key manager, USDC checkout & live tester
├── hooks/                              # Wallet state, mint inspection & Web-Lock SPL send hooks
├── lib/                                # Risk scoring adapter, formatter, Solana tx/pay/checkout libs
├── server/
│   ├── lib/api/                        # Typed CoinGecko, Helius & quote adapters + validation
│   ├── lib/intelligence/               # Lookalike registry, risk engine, market & chain aggregators
│   └── lib/billing/                    # SQLite Keystore (WAL), Ed25519 verifier & Mainnet USDC checker
├── tests/ & e2e/                       # Smoke tests + Playwright end-to-end mocked RPC/wallet suite
└── docs/                               # VPS deployment/rollback docs & registry provenance sources
```

---

## Setup from Zero

### 1. Prerequisites & Installation

- **Node.js `22+`** (CI targets Node 22; tested cleanly on Node 22 & 24) and **npm `10+`**

```bash
git clone https://github.com/sieralabs/handshake.git
cd handshake
npm ci
cp .env.example .env
```

### 2. Configure `.env`

`.env.example` contains safe placeholders only. Keep API secrets strictly server-side (`COINGECKO_*`, `HELIUS_*`, `HANDSHAKE_DB_PATH`). Production releases must point `HANDSHAKE_DB_PATH` to a shared persistent path outside immutable release folders (see [`docs/deployment.md`](docs/deployment.md)).

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `COINGECKO_API_PLAN` | Yes | `demo` or `pro`; selects `x-cg-demo-api-key` or `x-cg-pro-api-key`. |
| `COINGECKO_API_KEY` | Yes | Server-side CoinGecko API credential. |
| `COINGECKO_BASE_URL` | Yes | `https://api.coingecko.com/api/v3` or `https://pro-api.coingecko.com/api/v3`. |
| `HELIUS_API_KEY` | Yes | Server-side Helius credential for authority & holder evidence. |
| `HELIUS_BASE_URL` | No | Defaults to `https://api-mainnet.helius-rpc.com`. |
| `HANDSHAKE_DB_PATH` | Yes in prod | Unset locally (defaults to `.data/handshake.sqlite`); set an absolute path outside immutable release folders in prod (e.g. `/srv/handshake/shared/handshake.sqlite`). |
| `HANDSHAKE_SIWS_DOMAIN` | No | Canonical domain bound into SIWS messages (defaults to `handshake.sieralabs.com`). |
| `HANDSHAKE_TREASURY` | No | Mainnet USDC treasury owner address (supports off-curve PDAs). |
| `SOLANA_MAINNET_RPC_URL` | No | Server-side Solana Mainnet RPC for billing verification. |
| `SIGNAL_RATE_LIMIT_PER_MINUTE` | No | Anonymous `/api/signal` IP limit per minute (defaults to `30`). |
| `NEXT_PUBLIC_SOLANA_*_RPC_URL` | No | Optional public browser RPC endpoints for wallet sends (never put API keys here). |

### 3. Run Locally or Deploy

```bash
# Development server
npm run dev

# Production build & start
npm run build
npm run start
```

Open **`http://127.0.0.1:3000/`** for the Token Inspector and **`http://127.0.0.1:3000/dashboard`** for the Developer Console.

---

## Verify & Tests

```bash
npm run lint                  # ESLint (--max-warnings=0)
npm run typecheck             # Strict TypeScript check
npm test                      # Vitest suite (12 files, 82 tests) + Node tests (9 tests) + SDK tests (11 tests)
npm run build                 # Next.js production build
npx playwright install chromium  # One-time Chromium download for local E2E runs
npm run e2e                   # Playwright browser E2E suite (CI runs against production build on port 3101)
```

---

## Security & Honesty Boundaries

- **Non-Custodial Signing Only:** Users authenticate with off-chain Ed25519 signatures and approve SPL transfers inside their own wallet extension; private keys never leave the user's wallet.
- **Fail-Closed Verification:** Missing upstream keys or unreachable RPCs return `NotConfigured` / `Unknown` rather than fabricated scores; malformed mints or recipients are rejected before network egress or transaction assembly.
- **No Unbacked Marketing Claims:** All test counts, API tier quotas, and endpoints in this repository map directly to implemented modules and test suites. Informational verification only — not financial advice.

---

<p align="center">
  Built by <a href="https://github.com/sieralabs"><strong>SIERA Labs</strong></a> for <a href="https://superteam.fun"><strong>Superteam</strong></a> · Powered by <a href="https://www.coingecko.com/en/api"><strong>CoinGecko API</strong></a> &amp; <a href="https://solana.com"><strong>Solana</strong></a> · Released under the <a href="LICENSE">MIT License</a>.
</p>
