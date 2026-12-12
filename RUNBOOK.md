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
2026-12-12 13:00 WIB — [sdk-mcp] — triaged CodeRabbit MCP credential comment — initially treated as a stack-context false positive, then corrected after review showed the top branch was stale
2026-12-12 13:16 WIB — [sdk-mcp] — rebased the MCP PR onto the current SDK branch after CodeRabbit reviewed a stale stacked head — MCP head now includes the HTTPS, redirect, and 503 signal-card fixes; review threads resolved
2026-12-12 13:26 WIB — [sdk-mcp] — fixed deployment URL path-prefix hardening and restacked MCP — query and fragment delimiters, including empty suffixes, are rejected; lint, typecheck, and 11/11 SDK tests passed
2026-12-12 13:28 WIB — [sdk-mcp] — reran final MCP stdio e2e after review fixes — 2 tools listed and handshake_health returned status ok for service handshake

## CodeRabbit findings

- PR #38, `sdk/src/index.ts:104` — SDK error documentation still said every HTTP error throws even though documented 503 signal cards resolve — real documentation bug — `sdk/README.md` now explains the 503 card exception and tells callers to inspect `status`, `freshness`, `checks`, and `errors`.
- PR #38, `sdk/README.md:74` — Documentation omitted that a registered lookalike mint can return HTTP 200 with `status: caution` even when providers fail — real documentation bug — the Errors section now tells callers not to infer provider health from HTTP status or card status alone.
- PR #38, `sdk/README.md:74` — The malformed-503 guarantee was stronger than the shallow card validation — real bug — 503 cards now validate scalar fields plus every check, evidence, attribution, and provider-error entry before resolving.
- PR #39, `mcp/src/index.ts:7` — clean-checkout root typecheck could not resolve `@handshake/sdk` before package builds — real bug — root TypeScript path mapping now resolves the SDK source; lint, typecheck, and package builds passed.
- PR #39, `mcp/bin/handshake-mcp.js:10` — launcher recovery command omitted the SDK build prerequisite — real documentation bug — the message now recommends `npm run build:packages`.
- PR #39, `RUNBOOK.md:13` — comment claimed the SDK did not enforce the HTTPS and redirect protections described in the runbook — real stale-stack bug, initially mis-triaged as a false positive — cascading rebase applied so the current MCP head includes the lower SDK protections from commit `e352444`.
- PR #39, `mcp/src/index.ts:10-11` — forwarding `HANDSHAKE_API_KEY` over a remote HTTP base URL could expose the key — real stale-stack bug — cascading rebase applied so the current MCP head includes keyed HTTPS enforcement from commit `e352444`.
- PR #39, `mcp/src/index.ts:49` — documented HTTP 503 signal cards could lose `checks`, `freshness`, and provider `errors` — real stale-stack bug — cascading rebase applied so the current MCP head includes validated 503 card resolution from commits `2ccea1c` and `6913072`.
- PR #39, `mcp/src/index.ts:49` — credentialed signal requests could forward `x-api-key` through redirects — real stale-stack bug — cascading rebase applied so the current MCP head includes `redirect: "error"` for keyed requests from commit `e352444`.
- PR #39, `RUNBOOK.md:13` full-review repeat — runbook protections were absent from the stale pre-rebase MCP head — real stale-stack bug — same cascading rebase fixed the current head; thread resolved.
- PR #39, architecture review — MCP keyed deployments did not reject non-HTTPS destinations in the stale pre-rebase head — real stale-stack bug — same cascading rebase fixed the current head.
- PR #39, architecture review — MCP keyed requests did not reject redirects in the stale pre-rebase head — real stale-stack bug — same cascading rebase fixed the current head.
- PR #39, architecture review — the MCP signal tool did not preserve documented 503 diagnostics in the stale pre-rebase head — real stale-stack bug — same cascading rebase fixed the current head.
