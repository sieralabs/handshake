# Submission readiness

This document is the business-scope gate for Handshake. It records what can be shown from `work/handshake` and what must be verified before a human submits the project. **The submission is not submitted.**

## Readiness decision

The repository is ready for a live provider-backed Signal Card demo. The browser renders CoinGecko and Helius evidence, authority-aware scoring, top-10 holder concentration, and an exact public lookalike fixture. The Send workspace builds an SPL `TransferChecked` transaction to the exact typed recipient, requires explicit confirmation for any non-Genuine result, and is signed only by the connected wallet.

## Evidence inventory

- Product message: the page says “Know what you’re signing” and explains lookalike-token risk.
- User journey: English send/receive tabs, address entry, explicit check action, and wallet connection attempt.
- Safety boundary: no lookup result is fabricated when the provider is absent. Inspection alone is read-only; a transaction is only built, wallet-signed, and submitted when the user explicitly sends, after acknowledging any non-Genuine warnings.
- Server foundation: typed CoinGecko and Helius adapters validate inputs, apply timeouts, and normalize upstream errors.
- Solana foundation: Wallet Standard connection, SPL transfer construction, Solana Pay payloads, action-link HTTPS checks, and confirmation helpers.
- Security evidence: canonical-address checks, exact-mint comparison, trusted-program checks, revoked-authority checks, error sanitization, and secret redaction tests.
- Operations evidence: CI workflow and VPS release/rollback runbook.

## Integration notes

The following historical slice commits are retained as provenance; their functionality is integrated into the current work branch:

- `6896fac` — CoinGecko market intelligence.
- `791b1cd` — signal-card API.
- `fbcea2d` — English signal-card UI.
- `49d067b` — pure risk engine.
- `fffea78` — Helius mint evidence.

Do not claim a real SPL send transaction in screenshots or the pitch. After any backend change, rerun lint, typecheck, tests, build, and the full browser checklist.

## Final reviewer gate

- [ ] Confirm the target commit and branch.
- [ ] Confirm `app/page.tsx` matches the checked-out production UI.
- [ ] Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
- [ ] Run the three-minute demo with sanitized wallet/test data.
- [ ] Capture genuine, active-authority caution, and known-lookalike states from the provider-backed build.
- [ ] Verify README answers for CoinGecko and Solana match the checked-out code.
- [ ] Check screenshots and GIF for keys, addresses, cookies, extensions, and unrelated tabs.
- [ ] Record the final commit hash and asset paths.
- [ ] Have a human confirm the submission destination, then submit separately. No submission action belongs in this repository task.
