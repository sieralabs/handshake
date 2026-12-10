# Handshake project runbook

Progress log for submission-readiness work. Format: `YYYY-MM-DD HH:MM WIB — [type] — entry — result.` No secrets are recorded here.

- 2026-12-10 14:31 WIB — [start] — Submission-readiness pass started on `work/submission-ready`; confirmed 0 open PRs and that authority scoring, `/api/health`, and fixture-based Playwright E2E are already on `main` (PRs #15, #16); live site still serves an older build — scope confirmed.
- 2026-12-10 15:00 WIB — [code done] — Safe SPL send flow with risk gate, holder concentration fallback, Share link + toast, `?mint=` deep link, Pricing, labelled lookalike demo preset, CoinGecko attribution, and README/docs updates implemented — done.
- 2026-12-10 15:00 WIB — [tests + E2E pass] — lint, typecheck, `npm test` (52 Vitest + 8 Node), build, and 13/13 Playwright E2E on the local production build passed; local `/api/health` 200 and lookalike `/api/signal` caution verified; real devnet send through the UI confirmed (signature `3TaC9EQBkXeqhojCsWswXgp8UD6z6C5Y9PkK7LeTVA8DBrUPmu7GKnAhYC1AVttnc9C6NBA9TASziNwrH9zQho29`, finalized) — pass.
- 2026-12-10 15:01 WIB — [PR opened] — Opened #18 from `work/submission-ready` and marked it ready for review — open.
- 2026-12-10 15:56 WIB — [CI green] — Validate, E2E, CodeRabbit, and Devin Review checks passed on #18 through `bd97232`; local lint, typecheck, 63 Vitest + Node tests, build, and 16/16 Playwright E2E pass on the latest fix — green.
