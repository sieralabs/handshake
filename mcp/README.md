# @sieralabshandshake/mcp

Stdio MCP server exposing the verified public Handshake API endpoints as tools. Published on npm and powered by `@sieralabshandshake/sdk`.

## Run published package

```bash
npx -y @sieralabshandshake/mcp
```

## Build from source

From the repository root:

```bash
npm install
npm run build:sdk
npm run build:mcp
node mcp/dist/index.js
```

Optional environment variables:

- `HANDSHAKE_BASE_URL` — defaults to `https://handshake.sieralabs.com`
- `HANDSHAKE_API_KEY` — optional metered Handshake API key used only for `GET /api/signal/:mint`

## MCP client configuration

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

If you have a metered key, add `"HANDSHAKE_API_KEY": "hs_live_YOUR_KEY"` to `env`. Do not commit real keys.

## Tools

| Tool | Wrapped endpoint |
| --- | --- |
| `handshake_health` | `GET /api/health` |
| `handshake_signal` | `GET /api/signal/:mint` |

Wallet authentication, key management, billing, and transaction endpoints are intentionally outside the MCP surface.
