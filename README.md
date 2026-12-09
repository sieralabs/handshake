# Handshake

Handshake is a web application that brings market data from CoinGecko together with Solana-based wallet and network features. The repository is currently being assembled from an initial scaffold. Application packages and runtime commands will land in the feature branches that follow.

## Requirements

- Node.js LTS
- npm 10 or newer
- A CoinGecko API key when using an authenticated CoinGecko plan
- A Solana RPC endpoint and wallet configuration for chain features

## Local setup

Clone the repository, install the locked dependencies, and start the development server:

```bash
git clone https://github.com/sieralabs/handshake.git
cd handshake
cp .env.example .env
npm ci
npm run dev
```

The application reads runtime configuration from `.env`. Do not commit `.env` or API keys. The CI workflow runs `npm ci`, `npm run lint`, `npm run typecheck`, and `npm run build` on pull requests and branch pushes.

The initial scaffold does not yet include `package.json`, `package-lock.json`, or `.env.example`. Those files should be added with the first application milestone. Until then, the commands above describe the project contract rather than a runnable local install.

## CoinGecko usage

Use CoinGecko for market and token metadata. Keep requests behind the application server or a server-side data layer when the selected plan requires an API key. Do not expose a paid key in browser-delivered code.

Set `COINGECKO_BASE_URL` to the API base URL for the selected plan. Set `COINGECKO_API_KEY` on the server when authentication is required. The public demo API can use its documented base URL and rate limits without a key. Cache responses and handle rate-limit responses so a temporary provider failure does not break the page.

## Solana usage

Use `SOLANA_RPC_URL` for the cluster endpoint used by the application. Set `SOLANA_NETWORK` to the matching cluster, such as `mainnet-beta`, `devnet`, or `testnet`. If the application reads a specific on-chain program, set `SOLANA_PROGRAM_ID` to that program's public key.

Wallet signing must remain user-controlled. The application may request a connection or signature through a compatible wallet adapter, but it must not collect or store private keys. Use `devnet` while developing and verify the network before displaying balances or sending transactions.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_BASE_URL` | Yes for market data | CoinGecko API base URL. |
| `COINGECKO_API_KEY` | Depends on plan | Server-side CoinGecko credential. |
| `SOLANA_RPC_URL` | Yes for Solana features | Solana JSON-RPC endpoint. |
| `SOLANA_NETWORK` | Yes for Solana features | Cluster name used by the app. |
| `SOLANA_PROGRAM_ID` | If applicable | Program public key read by the app. |
| `PORT` | No | HTTP port for the production process. Defaults to the app framework's standard port. |

Use a deployment secret manager or a protected VPS environment file for credentials. Public client variables should be explicitly documented by the application framework before they are exposed to the browser.

## VPS deployment

The supported deployment shape is a Linux VPS running the built Node application behind a TLS-terminating reverse proxy. A deployment checklist is in [`docs/deployment.md`](docs/deployment.md).

At a high level:

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm run start
```

Run the process under a dedicated non-root user and supervise it with systemd, Docker, or another process manager. Put Nginx, Caddy, or an equivalent reverse proxy in front of the process. Configure TLS, firewall rules, log rotation, backups, and secret rotation according to the hosting environment.

## Milestone log

- **2026-12-09 — Repository scaffold:** Added the MIT license, repository-level ignore rules, CI contract, and English setup and deployment documentation.
- **Next — Application foundation:** Add the package manifest, lockfile, framework entry point, `.env.example`, linting, typechecking, and production start script.
- **Planned — Data and chain integrations:** Connect CoinGecko market data and Solana RPC and wallet flows with devnet-first testing.
- **Planned — Production hardening:** Add monitoring, rate-limit handling, secure secret management, and a repeatable VPS release process.

## License

This project is distributed under the [MIT License](LICENSE).
