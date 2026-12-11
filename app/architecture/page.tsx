import Link from 'next/link';
import type { Metadata } from 'next';
import { Navbar } from '../../components/navbar/Navbar';
import { EcosystemAndRulesSection } from '../../components/ecosystem/EcosystemAndRulesSection';
import { SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';
import '../../components/architecture/architecture.css';

export const metadata: Metadata = {
  title: 'Architecture & Guardrails — handshake',
  description:
    'Technical deep-dive into Handshake: fail-closed scoring weights, CoinGecko API telemetry, Helius Solana RPC checks, Token-2022 transfer byte verification, and Ed25519 USDC settlement.'
};

const SCORING_ROWS = [
  {
    signal: 'Market + On-chain + Identity Evidence',
    weight: '+40 / +40 / +20',
    effect: 'Verified (>= 80) when clean',
    detail: 'All three independent evidence signals required for a clean 100 score; absent providers fail closed.'
  },
  {
    signal: 'ACTIVE_MINT_AUTHORITY',
    weight: '-30 pts + Override',
    effect: 'Forces Caution',
    detail: 'Issuer can mint unlimited unbacked tokens; mandatory warning acknowledgment before SPL send.'
  },
  {
    signal: 'ACTIVE_FREEZE_AUTHORITY',
    weight: '-30 pts + Override',
    effect: 'Forces Caution',
    detail: 'Issuer key can freeze holder accounts; triggers explicit sender risk gate.'
  },
  {
    signal: 'SYMBOL_MISMATCH',
    weight: '-25 pts',
    effect: 'Drops 100 → 75 (< 80 Caution)',
    detail: 'Flags CoinGecko vs on-chain metadata symbol divergence (e.g., WSOL vs SOL on Wrapped SOL).'
  },
  {
    signal: 'KNOWN_LOOKALIKE',
    weight: 'Registry Override',
    effect: 'Forces Caution / LookalikeRisk',
    detail: 'Canonical Base58 lookup against DEFAULT_KNOWN_MINT_IDENTITIES flags impersonation clones fail-closed.'
  },
  {
    signal: 'Token-2022 permanentDelegate',
    weight: 'Extension Override',
    effect: 'Forces Caution + Ack Gate',
    detail: 'Detects active or unconfirmed permanent delegate authority capable of transferring/burning holder tokens.'
  },
  {
    signal: 'Token-2022 scaledUiAmount / Interest',
    weight: 'Hard Refusal',
    effect: 'Blocked in Send Flow',
    detail: 'Refuses transaction construction outright in fetchMintInfo() before reaching the wallet prompt.'
  },
  {
    signal: 'CONCENTRATED_HOLDERS (> 50%)',
    weight: 'Warning Check',
    effect: 'Flags Top-10 Share',
    detail: 'Surfaces supply concentration via Helius getTokenLargestAccounts or CoinGecko onchain holder fallback.'
  }
] as const;

export default function ArchitecturePage() {
  return (
    <main className="shell" id="top">
      <Navbar />

      <section className="arch-hero" aria-labelledby="arch-page-title">
        <div>
          <p className="hero-kicker">
            <span className="eyebrow-dot" />
            system architecture · fail-closed pre-sign pipeline
          </p>
          <h1 id="arch-page-title">inside handshake&apos;s verification &amp; byte-guard stack.</h1>
          <p className="arch-hero-sub">
            An end-to-end engineering breakdown of how CoinGecko telemetry, Helius Solana RPC reads, Token-2022 extension
            gates, compiled message byte verification, and Ed25519 Mainnet USDC billing fit together without custody.
          </p>
          <div className="arch-hero-actions">
            <Link href="/#check" className="ember-btn">
              ← Try Live Inspector
            </Link>
            <Link href="/docs#signal-api" className="ghost-pill-btn">
              Signal API Docs
            </Link>
            <Link href="/dashboard" className="ghost-pill-btn">
              Developer Console →
            </Link>
          </div>
        </div>

        <aside className="arch-telemetry-card" aria-label="Runtime system boundaries">
          <div className="arch-stat-cell">
            <span>UPSTREAM TIMEOUT</span>
            <strong>8,000 ms</strong>
            <small>AbortSignal cap + max 8 concurrent lookups</small>
          </div>
          <div className="arch-stat-cell">
            <span>PASS THRESHOLD</span>
            <strong>Score ≥ 80</strong>
            <small>Zero active Mint / Freeze / Delegate / Spoof</small>
          </div>
          <div className="arch-stat-cell">
            <span>SIGNING BOUNDARY</span>
            <strong>Byte-Exact</strong>
            <small>verifyPreparedTransactionMessage() pre-send</small>
          </div>
          <div className="arch-stat-cell">
            <span>KEY &amp; BILLING DB</span>
            <strong>SQLite · SHA-256</strong>
            <small>Ed25519 SIWS + Mainnet SPL USDC memo verify</small>
          </div>
        </aside>
      </section>

      <section className="deep-section" id="pipeline" aria-labelledby="pipeline-heading">
        <div className="section-intro">
          <div>
            <p className="section-label">01 · END-TO-END VERIFICATION PIPELINE</p>
            <h2 id="pipeline-heading">four deterministic stages from mint input to wallet signature.</h2>
          </div>
          <p className="section-helper">
            Invalid formats reject client-side; upstream calls stay strictly server-side behind bounded concurrency.
          </p>
        </div>

        <div className="pipeline-grid">
          <article className="pipeline-card">
            <div className="pipeline-top">
              <span className="pipeline-stage">STAGE 01</span>
              <span className="pipeline-arrow" aria-hidden="true">→</span>
            </div>
            <h3>Canonical &amp; Spoof Gate</h3>
            <p>
              Validates Base58 encoding via <code>PublicKey.toBase58()</code>, checks IP / wallet RPM bucket limits, and
              cross-checks the curated impersonation registry.
            </p>
            <code tabIndex={0} role="region" aria-label="Stage 1 spoof check signature">
              matchKnownLookalike(mint)
            </code>
          </article>

          <article className="pipeline-card">
            <div className="pipeline-top">
              <span className="pipeline-stage">STAGE 02</span>
              <span className="pipeline-arrow" aria-hidden="true">→</span>
            </div>
            <h3>Parallel Upstream Fetch</h3>
            <p>
              Executes CoinGecko contract, 7d market chart, and holder fallback concurrently with Helius <code>getAsset</code>{' '}
              and largest-account RPC reads.
            </p>
            <code tabIndex={0} role="region" aria-label="Stage 2 parallel provider fetch signature">
              Promise.allSettled([cg, helius])
            </code>
          </article>

          <article className="pipeline-card">
            <div className="pipeline-top">
              <span className="pipeline-stage">STAGE 03</span>
              <span className="pipeline-arrow" aria-hidden="true">→</span>
            </div>
            <h3>Fail-Closed Score Engine</h3>
            <p>
              Combines weighted market/on-chain/identity scores with explicit deductions and authority overrides; returns{' '}
              <code>unknown</code> if zero evidence arrives.
            </p>
            <code tabIndex={0} role="region" aria-label="Stage 3 deterministic scoring signature">
              buildSignalCard(mint, providers)
            </code>
          </article>

          <article className="pipeline-card">
            <div className="pipeline-top">
              <span className="pipeline-stage">STAGE 04</span>
              <span className="pipeline-arrow" aria-hidden="true">✓</span>
            </div>
            <h3>Byte Guard &amp; Send Lock</h3>
            <p>
              Confirms Token-2022 extensions live, matches compiled transaction bytes bit-for-bit after wallet signing, and
              locks duplicate tabs via Web Locks.
            </p>
            <code tabIndex={0} role="region" aria-label="Stage 4 byte-exact transaction guard signature">
              verifyPreparedTransactionMessage()
            </code>
          </article>
        </div>
      </section>

      <EcosystemAndRulesSection />

      <section className="deep-section" aria-labelledby="matrix-heading">
        <div className="section-intro">
          <div>
            <p className="section-label">03 · SCORING MATRIX</p>
            <h2 id="matrix-heading">exact weights, overrides &amp; fail-closed rules.</h2>
          </div>
          <p className="section-helper">
            Implemented directly in lib/signal-card.ts — capability facts never guess issuer intent.
          </p>
        </div>

        <div className="scoring-table-wrap" tabIndex={0} role="region" aria-label="Deterministic risk scoring matrix">
          <table className="scoring-table">
            <thead>
              <tr>
                <th>Check / Condition</th>
                <th>Score Weight</th>
                <th>Outcome</th>
                <th>Runtime Behaviour</th>
              </tr>
            </thead>
            <tbody>
              {SCORING_ROWS.map((row) => (
                <tr key={row.signal}>
                  <td>
                    <code>{row.signal}</code>
                  </td>
                  <td>
                    <strong>{row.weight}</strong>
                  </td>
                  <td>{row.effect}</td>
                  <td>{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="deep-section" id="transfer-guard" aria-labelledby="guard-heading">
        <div className="section-intro">
          <div>
            <p className="section-label">04 · EXECUTION &amp; BILLING BOUNDARIES</p>
            <h2 id="guard-heading">non-custodial safe send &amp; ed25519 usdc billing.</h2>
          </div>
          <p className="section-helper">
            Handshake never holds keys; signing happens inside the user&apos;s Wallet Standard extension.
          </p>
        </div>

        <div className="boundary-grid">
          <article className="boundary-card">
            <h3>SPL &amp; Token-2022 Safe Send Guards</h3>
            <p className="boundary-sub">
              Executed in <code>lib/solana/send-flow.ts</code> and <code>lib/solana/transfer.ts</code> across selected RPC
              clusters:
            </p>
            <ul className="boundary-list">
              <li>
                <strong>Target Account Type Guard</strong>
                <code>fetchRecipientAccountKind()</code> blocks transfers whose recipient is a Mint, SPL ATA, or
                executable Program account.
              </li>
              <li>
                <strong>Scaled UI Refusal &amp; Delegate Gate</strong>
                Refuses Token-2022 <code>scaledUiAmountConfig</code> / interest-bearing mints; requires manual warning
                checkbox if <code>permanentDelegate</code> is active or unconfirmed.
              </li>
              <li>
                <strong>Compiled Message Verification &amp; Web Locks</strong>
                <code>verifyPreparedTransactionMessage()</code> aborts submission on any byte mutation, while browser Web
                Locks + <code>handshake.pending.send.v1</code> block duplicate tab sends.
              </li>
            </ul>
          </article>

          <article className="boundary-card" id="settlement">
            <h3>Developer Console Auth &amp; USDC Checkout</h3>
            <p className="boundary-sub">
              Implemented across <code>server/lib/billing/</code> (<code>ed25519.ts</code>, <code>keystore.ts</code>,{' '}
              <code>usdc-verify.ts</code>):
            </p>
            <ul className="boundary-list">
              <li>
                <strong>Passwordless Ed25519 SIWS</strong>
                Issues domain- and nonce-bound challenges (<code>handshake.sieralabs.com</code>) verified via Node crypto
                to mint HttpOnly session cookies.
              </li>
              <li>
                <strong>Wallet-Scoped SHA-256 Metering</strong>
                Hashes issued API keys via SHA-256 and enforces monthly quotas (<code>10k / 100k / 2M</code>) plus RPM caps
                (<code>30 / 300 / 1,500</code>) across key rotations.
              </li>
              <li>
                <strong>On-Chain Mainnet USDC Settlement</strong>
                <code>verifyUsdcTransferOnChain()</code> verifies treasury ATA balance delta by{' '}
                <code>accountIndex</code>, exact <code>handshake:&lt;intent_id&gt;</code> memo, and single-use signature
                replay protection for Pro (<code>10 USDC</code>) and Institutional (<code>50 USDC</code>).
              </li>
            </ul>
          </article>
        </div>
      </section>

      <section className="arch-cta-banner" aria-label="Architecture next steps">
        <div>
          <p className="card-kicker">VERIFY LIVE OR INTEGRATE</p>
          <h2>inspect a mint now or provision metered api keys.</h2>
          <p>
            Run a zero-wallet Signal Report on any canonical or suspicious Solana mint, review API docs, or issue free
            Explorer keys in the Developer Console.
          </p>
        </div>
        <div className="arch-cta-actions">
          <Link href="/#check" className="ember-btn">
            Try Live Inspector →
          </Link>
          <Link href="/docs#signal-api" className="ghost-pill-btn">
            Signal API Docs
          </Link>
          <Link href="/dashboard" className="ghost-pill-btn">
            Open Console
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
