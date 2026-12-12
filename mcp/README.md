# @sieralabshandshake/mcp

Stdio MCP server exposing the verified public Handshake API endpoints as tools. It uses the `@sieralabshandshake/sdk` client and runs from the compiled repository workspace.

## Build

From the repository root:

```bash
npm install
npm run build:sdk
npm run build:mcp
```

## Run

```bash
node mcp/dist/index.js
```

After a clean install and build, the workspace bin is also available as `./node_modules/.bin/handshake-mcp`.

Optional environment variables:

- `HANDSHAKE_BASE_URL` — defaults to `https://handshake.sieralabs.com`
- `HANDSHAKE_API_KEY` — optional metered Handshake API key used only for `GET /api/signal/:mint`

## MCP client configuration

Use an absolute path for this repository checkout:

```json
{
  "mcpServers": {
    "handshake": {
      "command": "node",
      "args": ["/absolute/path/to/handshake/mcp/dist/index.js"],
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
