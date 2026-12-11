import './ecosystem.css';

export function EcosystemAndRulesSection() {
  return (
    <section className="arch-section" id="architecture" aria-labelledby="arch-heading">
      <div className="section-intro">
        <div>
          <p className="section-label">02 · COINGECKO × SOLANA ARCHITECTURE</p>
          <h2 id="arch-heading">how coingecko &amp; solana verify every transfer.</h2>
        </div>
        <p className="section-helper">
          fail-closed risk scoring combines live coingecko market telemetry with on-chain solana authority and byte
          checks.
        </p>
      </div>

      <div className="arch-grid" id="surfaces">
        <article className="arch-card">
          <div className="arch-head">
            <span className="arch-step">01 · COINGECKO API</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/coingecko-dark.png" alt="CoinGecko API" height={20} />
          </div>
          <h3>Market Depth, 7d Geometry &amp; Holder Fallback</h3>
          <p>
            Server-side adapters verify token identity, live USD pricing, 24h change, market cap, volume, 7-day trend,
            and on-chain holder concentration fallback without exposing keys.
          </p>
          <div className="arch-endpoints">
            <code>GET /coins/solana/contract/&#123;mint&#125;</code>
            <code>GET /coins/solana/contract/&#123;mint&#125;/market_chart?days=7</code>
            <code>GET /onchain/networks/solana/tokens/&#123;mint&#125;/info</code>
          </div>
        </article>

        <article className="arch-card">
          <div className="arch-head">
            <span className="arch-step">02 · SOLANA ON-CHAIN &amp; SETTLEMENT</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/solana-mark.png" alt="Solana" width={20} height={20} />
          </div>
          <h3>Authority Checks, Byte Guard, SIWS &amp; USDC</h3>
          <p>
            Reads real Mint &amp; Freeze authorities, enforces Token-2022 permanent-delegate &amp; scaled-UI protections,
            verifies compiled message bytes before wallet signing, and settles Pro / Institutional API tiers in Mainnet
            USDC via Ed25519 SIWS.
          </p>
          <div className="arch-endpoints">
            <code>verifyPreparedTransactionMessage() · Token-2022 &amp; SPL</code>
            <code>POST /api/auth/verify · Ed25519 SIWS wallet sessions</code>
            <code>POST /api/billing/confirm · SPL Mainnet USDC + Memo</code>
          </div>
        </article>
      </div>

      <div className="rules-strip" id="rules" aria-label="Deterministic risk scoring rules">
        <div className="rule-chip rule-chip-safe">
          <span>REVOKED AUTHORITIES</span>
          <strong>Genuine · 100</strong>
          <small>Mint &amp; Freeze revoked + market parity</small>
        </div>
        <div className="rule-chip rule-chip-warn">
          <span>ACTIVE MINT / FREEZE</span>
          <strong>-30 pts each · Caution</strong>
          <small>Requires explicit sender confirmation</small>
        </div>
        <div className="rule-chip rule-chip-danger">
          <span>LOOKALIKE REGISTRY</span>
          <strong>LookalikeRisk</strong>
          <small>Impersonation spoof flagged fail-closed</small>
        </div>
        <div className="rule-chip rule-chip-danger">
          <span>TOKEN-2022 GUARDS</span>
          <strong>Delegate acknowledgment / Scaled refusal</strong>
          <small>Exact-byte tx verification before RPC</small>
        </div>
      </div>
    </section>
  );
}
