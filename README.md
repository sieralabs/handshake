# Handshake

Handshake is a Solana transfer safety layer. It gives a sender a short, readable signal before they act: connect a compatible wallet, inspect an address, and pause when a token or mint does not match the identity they expected.

The current branch contains the production Signal Card UI, Wallet Standard connection boundary, server-side CoinGecko and Helius adapters, exact lookalike registry checks, authority-aware scoring, holder concentration evidence, input validation, and security tests. It also contains a safe SPL send flow: the sender connects a Wallet Standard wallet, enters a recipient, mint, and amount, inspects the mint's Signal Card, explicitly confirms any non-Genuine warning, signs in the wallet, and receives an on-chain-confirmed receipt with the signature and a Solana Explorer link.

> **Submission status:** not submitted. Do not describe the project as submitted until a human has completed and confirmed the submission.

## Positioning

### Target users

- Solana users who check a token or mint address before sending or receiving assets.
- Community moderators and support teams who need a plain-language explanation of a suspicious lookalike.
- Wallet, payment, and token teams that want a reusable verification signal without asking users to understand raw account data.

### Problem

A poisoned token can reuse a familiar name or logo while using a different mint address. A wallet connection by itself does not prove token identity. Users need a visible checkpoint that compares the address they entered with trusted identity evidence before they confirm an action.

### Why now

Solana transfers are fast and irreversible enough that a mistaken copy-paste can become an immediate loss. Handshake turns the existing pause before confirmation into a small, reviewable signal card. The current code provides strict address validation, exact-mint checks, authority-aware scoring, and explicit handling for unknown or lookalike states. The deployed flow renders provider-backed evidence through the Signal Card route.

## Current product surface

- English-only Signal Card UI with a `?mint=` deep link and a **Share link** action that copies the URL and confirms with a visible toast.
- A signal-card state model: `NotConfigured`, `Genuine`, `Caution`, `LookalikeRisk`, and `Unknown`.
- Authority-aware scoring: an active mint authority and an active freeze authority each subtract 30 points and force `Caution`. USDC therefore returns a score below 100 with both authorities named in its reasons.
- Top-10 holder concentration from Helius largest token accounts, falling back to the CoinGecko on-chain holders distribution. When neither returns data, the card shows **Holder data unavailable**.
- Exact lookalike registry matching. The **Demo: known lookalike** preset loads the documented public lookalike mint `GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr` (an impersonation of `noafKhcTKGZdBFsbWNp77Wtvr9LKkJnJddBmuurH7MT`, see [`docs/lookalike-registry-sources.md`](docs/lookalike-registry-sources.md)); it is a labelled demo path, not a recommendation.
- Safe SPL send (`lib/solana/send-flow.ts`), described below.
- `GET /api/health`, a provider-independent liveness probe returning `{status, service, version, timestamp}`.
- Separate [`/dashboard` Developer Console](/dashboard) with off-chain Ed25519 Sign-In With Solana (Solflare / Phantom), self-serve Explorer ($0) & one-time 14-day Pro trial API keys, per-wallet RPM & monthly quota telemetry, and live Mainnet USDC billing.

### Safe send flow

1. Connect a Wallet Standard wallet (or a Phantom/Solflare-style injected provider) that supports `solana:signTransaction`.
2. Enter the mint, amount, and the exact recipient wallet address. The recipient must be a canonical, on-curve Base58 address; it is never substituted, normalized, or replaced.
3. Inspect the mint. Any result other than `Genuine` with both mint and freeze authority confirmed revoked, and any send on devnet (Signal Cards describe mainnet), shows its reasons and requires the sender to tick **I reviewed these warnings and still want to send this token.** Warnings never hard-block the send.
4. Handshake reads the mint on the selected cluster (devnet or mainnet), supports SPL Token and Token-2022 (mints with scaled or interest-bearing display amounts are refused), rejects recipients that are token mints, token accounts, or programs, checks the sender balance, converts the amount to base units with integer math, and builds an idempotent recipient ATA instruction plus `TransferChecked` with `lib/solana/transfer.ts`.
5. The wallet signs. Before submitting, Handshake verifies the signed transaction message is byte-for-byte the one it built (no added, removed, or changed instructions) and carries the sender's signature.
6. The transaction is submitted, polled until confirmed (if the outcome is unknown, the signature is saved in the browser and sending stays paused until **Check transfer status** reports it confirmed, failed, or expired), and a receipt shows amount, recipient, network, signature, and the Solana Explorer link.

Signal Card evidence always comes from mainnet providers, so a devnet-only mint shows `Unknown` and goes through the confirmation step. Nothing sensitive is logged; private keys never enter the application.

## Screenshots

Captured from a local production build (`npm run build && npm run start`) of this branch without provider credentials, so provider checks show as not configured. The send receipt is a real devnet transfer.

| Known lookalike caution | Real devnet SPL send receipt | Pricing |
| --- | --- | --- |
| ![Known lookalike caution](docs/screenshots/lookalike-caution.png) | ![Devnet send receipt](docs/screenshots/devnet-send-receipt.png) | ![Pricing tiers](docs/screenshots/pricing.png) |

## Business model

| Tier | Price | Includes |
| --- | --- | --- |
| Explorer | $0, free forever | Web Signal Card, wallet-signed SPL sends with the risk gate, `GET /api/signal/:mint` at 30 requests per minute. |
| Pro | $49 per month, billed monthly | Dedicated API key, 300 requests per minute, 100,000 lookups per month, email support. |
| Institutional | $499 per month, billed monthly | 1,500 requests per minute, 2,000,000 lookups per month, custom lookalike registry entries, priority support. |

All pricing tiers are backed by the Developer Console (`/dashboard`), SQLite keystore (`server/lib/billing/keystore.ts`), per-wallet RPM and monthly request metering, and Solana Mainnet USDC transfer verification (`server/lib/billing/usdc-verify.ts`). Explorer (`$0`) and a one-time 14-day Pro Trial activate immediately after wallet sign-in; paid Pro (`49 USDC`) and Institutional (`499 USDC`) checkouts settle on-chain with memo-bound USDC transfers.

## Short submission answers

### How did you use CoinGecko?

We use CoinGecko through a server-side adapter for token identity, USD price, 24-hour change, market cap, volume, pools, seven-day market history, and the on-chain token info holders distribution (`/onchain/networks/solana/tokens/{mint}/info`, used as the top-10 concentration fallback). Requests validate the mint before network access, apply the configured demo or pro API-key header, enforce a timeout, and map upstream failures to stable errors. The browser renders the resulting evidence through the Signal Card endpoint with explicit CoinGecko attribution.

### How did you use Solana?

We use Solana for Wallet Standard discovery and explicit wallet connection, canonical public-key validation, Helius asset and authority evidence, ranked top-10 holder concentration, exact lookalike matching, Solana Pay request payloads, and signal scoring. Active mint/freeze authorities reduce the safety score and force `Caution`; a known registry match produces `LookalikeRisk`. The send flow builds an SPL `TransferChecked` transaction (SPL Token or Token-2022) to the exact recipient, has the connected wallet sign it, submits it over JSON-RPC, and confirms the signature on-chain. Private keys never enter the application.

## Local setup

Requirements: Node.js LTS and npm 10 or newer.

```bash
git clone https://github.com/sieralabs/handshake.git
cd handshake
cp .env.example .env
npm ci
npm run dev
```

The development server uses the framework default port unless `PORT` is set. Keep `.env` local and never commit API keys. The CI contract is:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e
```

`npm run e2e` runs Playwright against the production build on port 3101 (run `npx playwright install chromium` once). E2E tests use local fixtures and a mocked wallet and RPC; they never call CoinGecko, Helius, or a Solana cluster. CI runs them on Node 22.

For a production-shaped local check, run the commands above before `npm run start`. VPS release and rollback guidance remains in [`docs/deployment.md`](docs/deployment.md).

## Environment variables

`.env.example` contains placeholders only. All provider credentials are server-only. Do not rename them to `NEXT_PUBLIC_*`, `VITE_*`, or another browser-exposed prefix.

| Variable | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_PLAN` | Yes for CoinGecko adapter | `demo` or `pro`; selects the API-key header. |
| `COINGECKO_API_KEY` | Yes for the Signal Card demo | Server-side CoinGecko credential. The shared adapter permits documented public/demo access without a key, but Helius alone cannot produce a Genuine Signal Card. |
| `COINGECKO_BASE_URL` | Yes for CoinGecko adapter | CoinGecko API base URL matching the selected plan. |
| `HELIUS_API_KEY` | Yes for Helius adapter | Server-side Helius credential. |
| `HELIUS_BASE_URL` | No | Helius base URL; defaults to the mainnet API base in code. |
| `API_TIMEOUT_MS` | No | Upstream request timeout in milliseconds. |
| `API_MAX_LIMIT` | No | Deployment/configuration reference for maximum API page size. |
| `SIGNAL_RATE_LIMIT_PER_MINUTE` | No | Maximum anonymous signal lookups per IP per minute; defaults to 30. |
| `HANDSHAKE_DB_PATH` | Yes in prod | Absolute path to persistent SQLite file outside release directories (e.g. `/srv/handshake/shared/handshake.sqlite`). |
| `HANDSHAKE_SIWS_DOMAIN` | No | Domain bound into Sign-In With Solana messages; defaults to `handshake.sieralabs.com`. |
| `HANDSHAKE_TREASURY` | No | Solana Mainnet treasury owner address receiving USDC upgrades (supports PDAs). |
| `SOLANA_MAINNET_RPC_URL` | No | Server-side Solana Mainnet RPC URL used to verify USDC billing transfers. |
| `PORT` | No | Production HTTP port; defaults to the framework standard. |

| `NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL` | No | Browser RPC for devnet sends; defaults to `https://api.devnet.solana.com`. Public: never include an API key. |
| `NEXT_PUBLIC_SOLANA_MAINNET_RPC_URL` | No | Browser RPC for mainnet sends; defaults to `https://api.mainnet-beta.solana.com`. Public: never include an API key. |

`SOLANA_RPC_URL`, `SOLANA_NETWORK`, and `SOLANA_PROGRAM_ID` are not read by the current client.

## Attribution and safety notes

Handshake is distributed under the [MIT License](LICENSE). Market and holder data provided by [CoinGecko](https://www.coingecko.com/en/api); the Signal Card shows a CoinGecko attribution next to that data. On-chain mint evidence is provided by [Helius](https://www.helius.dev/). Both are used through server-side adapters under their API terms. Solana libraries are listed in `package.json`.

Do not put secrets, private keys, seed phrases, or wallet signing material in the repository, screenshots, logs, or demo recording. Wallet authorization and signing must remain user-controlled.

## Demo script (maximum three minutes)

1. **0:00–0:20 — Problem.** Say that a familiar token name or logo is not proof of the mint address. Handshake adds a review checkpoint before a transfer.
2. **0:20–0:50 — Product.** Show the English home view. Point out the send/receive control and the safety note.
3. **0:50–1:20 — Wallet boundary.** Click `Connect wallet`. Show either the connected Wallet Standard account in a sanitized environment or the clear unavailable-wallet state. Explain that the app requests connection only after the user clicks.
4. **1:20–2:00 — Signal flow.** Paste a test address and click `Check address`. Show the live provider-backed genuine, authority caution, or known-lookalike state. Then enter a recipient, confirm the warning, sign in the wallet, and show the receipt and Explorer link.
5. **2:00–2:35 — Engineering proof.** Briefly show the server adapter boundary, exact-address/token-program checks, timeout/error mapping, and tests. Do not open `.env` or print credentials.
6. **2:35–3:00 — Close.** State the free Signal Card path and the planned Pro community, API/widget, and enterprise paths. Say that the shown build is a readiness candidate and that submission has not been sent.

## E2E readiness checklist

- [ ] Run `npm ci` from a clean checkout.
- [ ] Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run e2e`.
- [ ] Start the app and verify the home view loads without provider credentials.
- [ ] Verify the English UI and send/receive tabs.
- [ ] Verify empty address does not start a check.
- [ ] Verify a non-empty address reaches `Unknown` without creating a transaction when the provider is unavailable.
- [ ] Verify a non-Genuine result requires the explicit confirmation before the wallet is asked to sign.
- [ ] Verify wallet connection handles a compatible wallet, no wallet, and connection failure without exposing secrets.
- [ ] Verify server adapters reject malformed addresses and map rate limits/timeouts to stable errors with mocked fetches.
- [ ] Verify genuine and poisoned-lookalike fixtures, including exact mint, trusted program, and revoked authority requirements.
- [ ] Verify deployment `.env` permissions and plan/base-URL pairing using the runbook; never print the file.
- [ ] Verify one exact lookalike registry fixture, one active-authority caution fixture, and one unavailable-provider state in the production-shaped build.

## Changelog since 1 December

All listed work landed on 9 December. The integrated Signal Card slices are present on `work/handshake`.

### Present on `work/handshake`

- `31f1686` — require a stopped service before migration.
- `1ff3dd9`, `a1d4bb6` — harden wallet account filtering and wallet/token validation.
- `adab998`, `a0df452`, `4ba24ab`, `e6b2a2f` — harden deployment migration, release, rollback, and validation runbooks.
- `909ddfd`, `1446165`, `b3bc7b7` — integrate application slices and address review findings.
- `c67c55f` — add fixture security coverage.
- `a9abf2a` — add Solana wallet and payment integration.
- `a92d3b0` — add typed market-data API adapters.
- `f6d5d73`, `7679233` — build and integrate the English transfer interface.

### Integrated Signal Card slices

- `6896fac` (`feature/coingecko-intelligence`) — CoinGecko market-intelligence slice.
- `791b1cd` (`feature/monster-signal-api`) — signal-card API slice.
- `fbcea2d` (`feature/monster-ui`) — English token signal-card UI slice.
- `49d067b` (`feature/monster-risk`) — pure handshake risk engine.
- `fffea78` (`feature/monster-solana`) — Helius-backed Solana mint evidence.


## Submission readiness

See [`docs/submission-readiness.md`](docs/submission-readiness.md) for the release gate, evidence inventory, integration notes, and final reviewer checklist. The repository is not a submitted application.
