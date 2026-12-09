# Handshake

Handshake is a Solana transfer safety layer. It gives a sender a short, readable signal before they act: connect a compatible wallet, inspect an address, and pause when a token or mint does not match the identity they expected.

The current branch contains the production Signal Card UI, Wallet Standard connection boundary, server-side CoinGecko and Helius adapters, exact lookalike registry checks, authority-aware scoring, holder concentration evidence, input validation, and security tests. The current flow is deliberately read-only: it verifies a mint and prepares a Solana Pay receive URI, but it does not build, sign, submit, or confirm an SPL send transaction.

> **Submission status:** not submitted. This branch is documentation and submission-readiness work only. Do not describe the project as submitted until a human has completed and confirmed the submission.

## Positioning

### Target users

- Solana users who check a token or mint address before sending or receiving assets.
- Community moderators and support teams who need a plain-language explanation of a suspicious lookalike.
- Wallet, payment, and token teams that want a reusable verification signal without asking users to understand raw account data.

### Problem

A poisoned token can reuse a familiar name or logo while using a different mint address. A wallet connection by itself does not prove token identity. Users need a visible checkpoint that compares the address they entered with trusted identity evidence before they confirm an action.

### Why now

Solana transfers are fast and irreversible enough that a mistaken copy-paste can become an immediate loss. Handshake turns the existing pause before confirmation into a small, reviewable signal card. The current code already provides strict address validation, exact-mint checks, allow-listed SPL token-program checks, and explicit handling for unknown or lookalike states. Provider-backed evidence is the next integration step.

## Current product surface

Available on `work/handshake` today:

- English and Bahasa Indonesia controls.
- Send/receive workspace with address, amount, and currency fields.
- Wallet Standard discovery and explicit user-requested wallet connection.
- A signal-card state model: `NotConfigured`, `Genuine`, `Caution`, `LookalikeRisk`, and `Unknown`.
- A server-side CoinGecko adapter for balances, transfers, token metadata, pools, fiat prices, and historical market charts.
- A server-side Helius adapter for enhanced native SOL transaction history.
- Solana SPL transfer construction, Solana Pay payload construction, HTTPS-only action links, and signature confirmation helpers.
- Security helpers for canonical addresses, exact mint matching, token-program checks, revoked mint authority, stable API errors, and recursive secret redaction.

The browser `handshakeService` is intentionally a safe seam. It displays only provider-backed evidence, keeps active mint/freeze authority risk separate from identity mismatch, and never calls a wallet signing method. A real send flow is intentionally out of scope until recipient validation, exact amount conversion, transaction preview, wallet signing, blockhash confirmation, and failure-state tests are complete.

## Business model

The product path is designed around a free trust signal and paid distribution:

- **Free Signal Card:** one-off address checks and a readable genuine/lookalike/unknown result for individual users. The current UI shape supports this experience; provider wiring is pending.
- **Pro community:** saved checks, shared moderation workflows, team history, and higher provider limits for token communities and support teams. This is planned, not implemented.
- **API and widget:** a paid verification API and embeddable card for wallets, explorers, payment pages, and token launch surfaces. The current server adapters are foundations, not a public billing product.
- **Enterprise:** volume limits, audit exports, support, policy controls, and private deployment options. This is planned, not implemented.

No pricing, customer count, revenue, or production SLA is claimed by this repository.

## Short submission answers

### How did you use CoinGecko?

We use CoinGecko through a server-side adapter for token identity, USD price, 24-hour change, market cap, volume, pools, and seven-day market history. Requests validate the mint before network access, apply the configured demo or pro API-key header, enforce a timeout, and map upstream failures to stable errors. The browser renders the resulting evidence through the Signal Card endpoint with explicit CoinGecko attribution.

### How did you use Solana?

We use Solana for Wallet Standard discovery and explicit wallet connection, canonical public-key validation, Helius asset and authority evidence, ranked top-10 holder concentration, exact lookalike matching, Solana Pay request payloads, and read-only signal scoring. Active mint/freeze authorities reduce the safety score and force `Caution`; a known registry match produces `LookalikeRisk`. The current page does not submit or sign a transaction, and private keys never enter the application.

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
```

For a production-shaped local check, run the commands above before `npm run start`. VPS release and rollback guidance remains in [`docs/deployment.md`](docs/deployment.md).

## Environment variables

`.env.example` contains placeholders only. All provider credentials are server-only. Do not rename them to `NEXT_PUBLIC_*`, `VITE_*`, or another browser-exposed prefix.

| Variable | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_PLAN` | Yes for CoinGecko adapter | `demo` or `pro`; selects the API-key header. |
| `COINGECKO_API_KEY` | Depends on plan | Server-side CoinGecko credential. Blank is allowed for documented public/demo access. |
| `COINGECKO_BASE_URL` | Yes for CoinGecko adapter | CoinGecko API base URL matching the selected plan. |
| `HELIUS_API_KEY` | Yes for Helius adapter | Server-side Helius credential. |
| `HELIUS_BASE_URL` | No | Helius base URL; defaults to the mainnet API base in code. |
| `API_TIMEOUT_MS` | No | Upstream request timeout in milliseconds. |
| `API_MAX_LIMIT` | No | Deployment/configuration reference for maximum API page size. |
| `PORT` | No | Production HTTP port; defaults to the framework standard. |

`SOLANA_RPC_URL`, `SOLANA_NETWORK`, and `SOLANA_PROGRAM_ID` are not read by the current client. Do not claim that they configure the current wallet or transfer flow. Solana helpers receive their `Connection` and network details from their caller.

## Attribution and safety notes

Handshake is distributed under the [MIT License](LICENSE). CoinGecko and Helius are upstream services used through server-side adapters; follow their current attribution and API terms when the adapters are exposed in a deployed product. Solana libraries are listed in `package.json`.

Do not put secrets, private keys, seed phrases, or wallet signing material in the repository, screenshots, logs, or demo recording. Wallet authorization and signing must remain user-controlled.

## Screenshot and GIF checklist

Before submission, capture the actual build rather than a design mockup:

- [ ] Hero view with the `handshake` mark, safety message, and no wallet address or secret visible.
- [ ] English view showing the address field, amount/currency controls, and `NotConfigured` state when no provider is connected.
- [ ] Bahasa Indonesia view showing the language toggle and translated safety copy.
- [ ] Wallet connection attempt with a test wallet or the explicit unavailable-wallet message; never show a real balance or personal address.
- [ ] If the provider-backed signal slice is merged, capture one genuine and one lookalike result using fixtures or devnet data, with the mint address visible only when it is safe to share.
- [ ] A short GIF under three minutes that follows the demo script below. Remove browser extensions, API keys, cookies, and unrelated tabs from the recording.
- [ ] Add final image/GIF paths and source commit to the submission record. Do not claim live provider data if the integration is still pending.

## Demo script (maximum three minutes)

1. **0:00–0:20 — Problem.** Say that a familiar token name or logo is not proof of the mint address. Handshake adds a review checkpoint before a transfer.
2. **0:20–0:50 — Product.** Show the English home view, switch to Bahasa Indonesia, and switch back. Point out the send/receive control and the safety note.
3. **0:50–1:20 — Wallet boundary.** Click `Connect wallet`. Show either the connected Wallet Standard account in a sanitized environment or the clear unavailable-wallet state. Explain that the app requests connection only after the user clicks.
4. **1:20–2:00 — Signal flow.** Paste a test address and click `Check address`. Show the live provider-backed genuine, authority caution, or known-lookalike state. Explain that the Send tab is a read-only verification boundary and does not sign or submit a transaction.
5. **2:00–2:35 — Engineering proof.** Briefly show the server adapter boundary, exact-address/token-program checks, timeout/error mapping, and tests. Do not open `.env` or print credentials.
6. **2:35–3:00 — Close.** State the free Signal Card path and the planned Pro community, API/widget, and enterprise paths. Say that the shown build is a readiness candidate and that submission has not been sent.

## E2E readiness checklist

- [ ] Run `npm ci` from a clean checkout.
- [ ] Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
- [ ] Start the app and verify the home view loads without provider credentials.
- [ ] Verify English/Indonesian switching and send/receive tabs.
- [ ] Verify empty address does not start a check.
- [ ] Verify a non-empty address reaches `Unknown` without creating a transaction when the provider is unavailable.
- [ ] Verify wallet connection handles a compatible wallet, no wallet, and connection failure without exposing secrets.
- [ ] Verify server adapters reject malformed addresses and map rate limits/timeouts to stable errors with mocked fetches.
- [ ] Verify genuine and poisoned-lookalike fixtures, including exact mint, trusted program, and revoked authority requirements.
- [ ] Verify deployment `.env` permissions and plan/base-URL pairing using the runbook; never print the file.
- [ ] Verify one exact lookalike registry fixture, one active-authority caution fixture, and one unavailable-provider state in the production-shaped build.

## Changelog since 1 December

All listed work landed on 9 December. The first group is present on `work/handshake`; the second group exists on parallel feature branches and is **waiting for merge**.

### Present on `work/handshake`

- `31f1686` — require a stopped service before migration.
- `1ff3dd9`, `a1d4bb6` — harden wallet account filtering and wallet/token validation.
- `adab998`, `a0df452`, `4ba24ab`, `e6b2a2f` — harden deployment migration, release, rollback, and validation runbooks.
- `909ddfd`, `1446165`, `b3bc7b7` — integrate application slices and address review findings.
- `c67c55f` — add fixture security coverage.
- `a9abf2a` — add Solana wallet and payment integration.
- `a92d3b0` — add typed market-data API adapters.
- `f6d5d73`, `7679233` — build and integrate the bilingual transfer interface.

### Waiting for merge into `work/handshake`

- `6896fac` (`feature/coingecko-intelligence`) — CoinGecko market-intelligence slice.
- `791b1cd` (`feature/monster-signal-api`) — signal-card API slice.
- `fbcea2d` (`feature/monster-ui`) — bilingual token signal-card UI slice.
- `49d067b` (`feature/monster-risk`) — pure handshake risk engine.
- `fffea78` (`feature/monster-solana`) — Helius-backed Solana mint evidence.

These pending hashes are integration notes, not evidence that the slices are active in the current page. This business branch does not merge them.

## Submission readiness

See [`docs/submission-readiness.md`](docs/submission-readiness.md) for the release gate, evidence inventory, integration notes, and final reviewer checklist. The repository is not a submitted application.
