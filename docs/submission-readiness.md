# Submission readiness

This document is the business-scope gate for Handshake. It records what can be shown from `work/handshake`, what is waiting for merge, and what must be verified before a human submits the project. **The submission is not submitted.**

## Readiness decision

The repository is ready for a documentation-backed demo of the current UI and safety boundaries. It is not ready to claim a live provider-backed Signal Card in the browser. The `handshakeService` still returns `NotConfigured`, so the reviewer script must show that state unless the provider-backed slice is merged and revalidated.

## Evidence inventory

- Product message: the page says “Know what you’re signing” and explains lookalike-token risk.
- User journey: language toggle, send/receive tabs, address entry, explicit check action, and wallet connection attempt.
- Safety boundary: no lookup result is fabricated when the provider is absent; no transaction is created by the current page flow.
- Server foundation: typed CoinGecko and Helius adapters validate inputs, apply timeouts, and normalize upstream errors.
- Solana foundation: Wallet Standard connection, SPL transfer construction, Solana Pay payloads, action-link HTTPS checks, and confirmation helpers.
- Security evidence: canonical-address checks, exact-mint comparison, trusted-program checks, revoked-authority checks, error sanitization, and secret redaction tests.
- Operations evidence: CI workflow and VPS release/rollback runbook.

## Integration notes

The following commits are visible in parallel branches but are not merged into `work/handshake` at the time of this branch:

- `6896fac` — CoinGecko market intelligence.
- `791b1cd` — signal-card API.
- `fbcea2d` — bilingual signal-card UI.
- `49d067b` — pure risk engine.
- `fffea78` — Helius mint evidence.

Do not submit screenshots as if these slices are active in the current page. After merge, rerun lint, typecheck, tests, build, and the full browser checklist. This business branch does not merge or deploy any slice.

## Final reviewer gate

- [ ] Confirm the target commit and branch.
- [ ] Confirm `app/page.tsx` was not changed by this documentation work.
- [ ] Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
- [ ] Run the three-minute demo with sanitized wallet/test data.
- [ ] Capture the current `NotConfigured` state, or re-capture genuine/lookalike states only after the provider-backed merge.
- [ ] Verify README answers for CoinGecko and Solana match the checked-out code.
- [ ] Check screenshots and GIF for keys, addresses, cookies, extensions, and unrelated tabs.
- [ ] Record the final commit hash and asset paths.
- [ ] Have a human confirm the submission destination, then submit separately. No submission action belongs in this repository task.
