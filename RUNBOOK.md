# Runbook

2026-12-12 12:12 WIB — [sdk-mcp] — verified live public API endpoints health and signal — GET /api/health returned 200, GET /api/signal/:mint returned 200 for Bonk, and invalid mint returned documented 400 invalid_mint
2026-12-12 12:12 WIB — [sdk-mcp] — implemented TypeScript SDK for health and signal — lint, typecheck, 82 Vitest tests, 8 smoke tests, and 6 initial mock-HTTP SDK tests passed
2026-12-12 12:12 WIB — [sdk-mcp] — ran direct SDK live check — health returned handshake: ok and Bonk signal returned verified with score 100
2026-12-12 12:12 WIB — [sdk-mcp] — fixed Devin Review SDK finding — malformed mints are rejected locally before URL normalization; 7/7 mock-HTTP SDK tests passed
2026-12-12 12:16 WIB — [sdk-mcp] — implemented stdio MCP server for health and signal — lint, typecheck, workspace builds, 82 Vitest tests, 8 smoke tests, and 7 mock-HTTP SDK tests passed
2026-12-12 12:16 WIB — [sdk-mcp] — ran MCP stdio e2e through the workspace bin against the live API — 2 tools listed and handshake_health returned status ok for service handshake
2026-12-12 12:30 WIB — [sdk-mcp] — fixed Devin Review signal-card error handling — documented 503 provider-error cards now retain freshness and diagnostics; 9/9 mock-HTTP SDK tests and a live signal check passed
2026-12-12 12:30 WIB — [sdk-mcp] — fixed clean-checkout MCP typecheck — root TypeScript path mapping resolves the SDK source before package builds; lint, typecheck, and package builds passed
2026-12-12 12:33 WIB — [sdk-mcp] — fixed first CodeRabbit review round — documented 503 signal-card semantics and corrected the MCP launcher recovery command
2026-12-12 12:43 WIB — [sdk-mcp] — fixed second CodeRabbit SDK review round — documented lookalike caution behavior and fully validated 503 signal cards; 9/9 SDK tests and a live signal check passed
2026-12-12 12:45 WIB — [sdk-mcp] — hardened metered SDK requests — API keys now require HTTPS and reject redirects; 10/10 mock-HTTP SDK tests passed
2026-12-12 13:00 WIB — [sdk-mcp] — triaged CodeRabbit MCP credential comment — false positive in stack context because the HTTPS and redirect protection lives in the lower SDK PR branch

## CodeRabbit findings

- PR #38, `sdk/src/index.ts:104` — SDK error documentation still said every HTTP error throws even though documented 503 signal cards resolve — real documentation bug — `sdk/README.md` now explains the 503 card exception and tells callers to inspect `status`, `freshness`, `checks`, and `errors`.
- PR #38, `sdk/README.md:74` — Documentation omitted that a registered lookalike mint can return HTTP 200 with `status: caution` even when providers fail — real documentation bug — the Errors section now tells callers not to infer provider health from HTTP status or card status alone.
- PR #38, `sdk/README.md:74` — The malformed-503 guarantee was stronger than the shallow card validation — real bug — 503 cards now validate scalar fields plus every check, evidence, attribution, and provider-error entry before resolving.
- PR #39, `mcp/src/index.ts:7` — clean-checkout root typecheck could not resolve `@handshake/sdk` before package builds — real bug — root TypeScript path mapping now resolves the SDK source; lint, typecheck, and package builds passed.
- PR #39, `mcp/bin/handshake-mcp.js:10` — launcher recovery command omitted the SDK build prerequisite — real documentation bug — the message now recommends `npm run build:packages`.
- PR #39, `RUNBOOK.md:13` — comment claimed the SDK did not enforce the HTTPS and redirect protections described in the runbook — false positive in stack context — the protection is implemented in the lower SDK PR branch at commit `e352444`, while this top PR only adds the MCP and runbook layer.
