# Signal Card API integration notes

- Endpoint: `GET /api/signal/:mint`.
- Invalid/non-canonical Solana mints return HTTP 400 before either provider function is created or invoked.
- The route uses `lib/signal-card.ts` provider seams. CoinGecko reads `COINGECKO_API_KEY`; Helius reads `HELIUS_API_KEY`. Secrets are only read server-side and are never included in the response.
- Missing keys and provider failures are explicit in `errors`; the aggregator never invents token, market, or on-chain fields. A two-provider failure returns HTTP 503 with `status: "error"`.
- Provider adapters may be replaced by dependency injection into `buildSignalCard(mint, providers, checkedAt)` without changing the route contract. Keep provider payloads limited to evidence that was actually returned.
- `app/page.tsx` renders the provider-backed card, and the Send workspace builds, wallet-signs, submits, and confirms an SPL transfer through `lib/solana/send-flow.ts`.
- CoinGecko attribution is represented as `CoinGecko`; Helius attribution as `Helius`. If product copy requires legal attribution text, update `attribution` centrally in `lib/signal-card.ts`.

## Score and status contract

- `score` is a bounded 0–100 safety score based on returned evidence coverage and known deductions; it is not a guarantee that a token is risk-free.
- Active mint and freeze authorities each deduct 30 points and force `status: "caution"`. Missing authority fields remain unknown and are not treated as revoked.
- A `KNOWN_LOOKALIKE` check is separate from authority risk. Exact membership in the auditable registry produces `status: "caution"` at the API boundary and `LookalikeRisk` in the browser service.
- The default registry contains only a documented public impersonation fixture. Names, symbols, prefixes, dust, and timing alone never classify a mint.
