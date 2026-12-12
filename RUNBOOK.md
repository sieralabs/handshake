# Runbook

2026-12-12 12:12 WIB — [sdk-mcp] — verified live public API endpoints health and signal — GET /api/health returned 200, GET /api/signal/:mint returned 200 for Bonk, and invalid mint returned documented 400 invalid_mint
2026-12-12 12:12 WIB — [sdk-mcp] — implemented TypeScript SDK for health and signal — lint, typecheck, 82 Vitest tests, 8 smoke tests, and 6 initial mock-HTTP SDK tests passed
2026-12-12 12:12 WIB — [sdk-mcp] — ran direct SDK live check — health returned handshake: ok and Bonk signal returned verified with score 100
2026-12-12 12:12 WIB — [sdk-mcp] — fixed Devin Review SDK finding — malformed mints are rejected locally before URL normalization; 7/7 mock-HTTP SDK tests passed
2026-12-12 12:16 WIB — [sdk-mcp] — implemented stdio MCP server for health and signal — lint, typecheck, workspace builds, 82 Vitest tests, 8 smoke tests, and 7 mock-HTTP SDK tests passed
2026-12-12 12:16 WIB — [sdk-mcp] — ran MCP stdio e2e through the workspace bin against the live API — 2 tools listed and handshake_health returned status ok for service handshake

## CodeRabbit findings

No CodeRabbit findings completed yet.
