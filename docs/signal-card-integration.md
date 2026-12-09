# Signal Card API integration notes

- Endpoint: `GET /api/signal/:mint`.
- Invalid/non-canonical Solana mints return HTTP 400 before either provider function is created or invoked.
- The route uses `lib/signal-card.ts` provider seams. CoinGecko reads `COINGECKO_API_KEY`; Helius reads `HELIUS_API_KEY`. Secrets are only read server-side and are never included in the response.
- Missing keys and provider failures are explicit in `errors`; the aggregator never invents token, market, or on-chain fields. A two-provider failure returns HTTP 503 with `status: "error"`.
- Provider adapters may be replaced by dependency injection into `buildSignalCard(mint, providers, checkedAt)` without changing the route contract. Keep provider payloads limited to evidence that was actually returned.
- `app/page.tsx` is intentionally unchanged. This branch does not deploy or merge.
- CoinGecko attribution is represented as `CoinGecko`; Helius attribution as `Helius`. If product copy requires legal attribution text, update `attribution` centrally in `lib/signal-card.ts`.
