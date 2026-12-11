import './ecosystem.css';

export function EcosystemAndRulesSection() {
  return (
    <section className="arch-section" id="architecture" aria-labelledby="arch-heading">
      <div className="section-intro">
        <div>
          <p className="section-label">02 · UPSTREAM TELEMETRY &amp; ENDPOINTS</p>
          <h2 id="arch-heading">CoinGecko market feed &amp; Solana RPC stack.</h2>
        </div>
        <p className="section-helper">
          Server-side adapters enforce an 8,000 ms timeout and fail-closed classification before forwarding evidence to
          the browser.
        </p>
      </div>

      <div className="arch-grid" id="surfaces">
        <article className="arch-card">
          <div className="arch-head">
            <span className="arch-step">01 · COINGECKO API ADAPTER</span>
            <span className="arch-brand-pill">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/coingecko-mark.svg" alt="" width={15} height={15} />
              <span>CoinGecko API</span>
            </span>
          </div>
          <h3>Market Depth, 7d Geometry &amp; Holder Fallback</h3>
          <p>
            Server route handlers verify canonical identity, USD price, 24h change, market cap, 7-day trend series,
            and on-chain holder distribution fallback without leaking COINGECKO_API_KEY.
          </p>
          <div className="arch-endpoints">
            <code tabIndex={0} role="region" aria-label="CoinGecko Solana contract endpoint">
              GET /coins/solana/contract/&#123;mint&#125;
            </code>
            <code tabIndex={0} role="region" aria-label="CoinGecko 7-day market chart endpoint">
              GET /coins/solana/contract/&#123;mint&#125;/market_chart?days=7
            </code>
            <code tabIndex={0} role="region" aria-label="CoinGecko Solana on-chain token info endpoint">
              GET /onchain/networks/solana/tokens/&#123;mint&#125;/info
            </code>
          </div>
        </article>

        <article className="arch-card">
          <div className="arch-head">
            <span className="arch-step">02 · SOLANA RPC &amp; SETTLEMENT</span>
            <span className="arch-brand-pill">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/solana-mark.png" alt="" width={14} height={14} />
              <span>Solana + Helius RPC</span>
            </span>
          </div>
          <h3>Authority State, Byte Guard, SIWS &amp; USDC</h3>
          <p>
            Reads real Mint &amp; Freeze authorities, parses Token-2022 permanent-delegate &amp; scaled-UI extensions,
            verifies compiled message bytes prior to signing, and settles API tiers in Mainnet USDC.
          </p>
          <div className="arch-endpoints">
            <code tabIndex={0} role="region" aria-label="Solana transaction byte verification helper">
              verifyPreparedTransactionMessage() · Token-2022 &amp; SPL
            </code>
            <code tabIndex={0} role="region" aria-label="Ed25519 SIWS authentication endpoint">
              POST /api/auth/verify · Ed25519 SIWS sessions
            </code>
            <code tabIndex={0} role="region" aria-label="Mainnet USDC billing confirmation endpoint">
              POST /api/billing/confirm · Mainnet USDC + Memo
            </code>
          </div>
        </article>
      </div>

      <div className="rules-strip" id="rules" aria-label="Deterministic risk scoring rules">
        <div className="rule-chip rule-chip-safe">
          <span>REVOKED AUTHORITIES</span>
          <strong>Genuine · 100</strong>
          <small>Mint &amp; Freeze revoked + canonical market parity</small>
        </div>
        <div className="rule-chip rule-chip-warn">
          <span>ACTIVE MINT / FREEZE</span>
          <strong>-30 pts each · Caution</strong>
          <small>Mandatory explicit confirmation prior to transfer</small>
        </div>
        <div className="rule-chip rule-chip-danger">
          <span>LOOKALIKE REGISTRY</span>
          <strong>Forced Caution · Spoof</strong>
          <small>Known copycat spoof flagged fail-closed</small>
        </div>
        <div className="rule-chip rule-chip-danger">
          <span>TOKEN-2022 GUARDS</span>
          <strong>Delegate Ack / Scaled Block</strong>
          <small>Byte-exact verification before RPC broadcast</small>
        </div>
      </div>
    </section>
  );
}
