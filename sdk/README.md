# Handshake TypeScript SDK

Typed TypeScript client for the public Handshake API at `https://handshake.sieralabs.com`.

The client wraps only the public endpoints documented in [`../docs/signal-card-integration.md`](../docs/signal-card-integration.md), [`../lib/docs-content.ts`](../lib/docs-content.ts), and the main README, then verified against the live service:

| Method | Endpoint |
| --- | --- |
| `health()` | `GET /api/health` |
| `signal(mint)` | `GET /api/signal/:mint` |

Wallet authentication, key management, billing, and Solana transaction relay endpoints are not included because they require interactive wallet/session flows rather than anonymous public reads.

## Install and build

This package is not published to the npm registry. From this repository checkout:

```bash
npm install
npm run build:sdk
```

To use it from another local project, install the folder directly:

```bash
npm install /path/to/handshake/sdk
```

## Usage

```ts
import { HandshakeClient } from "@handshake/sdk";

const client = new HandshakeClient();

const health = await client.health();
console.log(`${health.service}: ${health.status}`);

const signal = await client.signal("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
console.log(`${signal.mint}: ${signal.status}, score ${signal.score}`);
```

Runnable example from the repository root after `npm install && npm run build:sdk`:

```bash
node --input-type=module -e '
import { HandshakeClient } from "./sdk/dist/index.js";
const client = new HandshakeClient();
const health = await client.health();
console.log(`${health.service}: ${health.status}`);
const signal = await client.signal("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
console.log(`signal: ${signal.status}, score ${signal.score}`);
'
```

## Optional metered API key

Anonymous signal requests use the service's public rate limit. If you have a Handshake API key, pass it when constructing the client:

```ts
const client = new HandshakeClient({ apiKey: "hs_live_YOUR_KEY" });
```

Metered requests that carry `x-api-key` require an HTTPS `baseUrl` and reject redirects instead of forwarding the key to a redirect target; use the final deployment URL in `baseUrl`. Deployment URLs with query strings or fragments are rejected so the effective request path stays inside the configured path prefix.

A custom deployment or test server can be selected with `baseUrl`:

```ts
const client = new HandshakeClient({ baseUrl: "http://127.0.0.1:3000" });
```

## Errors

HTTP errors throw `HandshakeApiError`. The error exposes `status`, `code`, `detail`, and the parsed response `body` when available.

`signal(mint)` has one documented exception: when both providers fail and no registered lookalike match applies, the API returns HTTP 503 with a complete signal card whose `status` is `"error"`. The SDK resolves with that card instead of throwing so callers can inspect `card.status`, `card.freshness`, `card.checks`, and `card.errors`. A registered lookalike mint can return HTTP 200 with `status: "caution"` even when providers fail, so callers should not infer provider health from HTTP status or `card.status` alone. Malformed 503 responses still throw `HandshakeApiError`.

## Tests

```bash
npm run test:sdk
```

The tests use mocked HTTP responses and do not call the live service.
