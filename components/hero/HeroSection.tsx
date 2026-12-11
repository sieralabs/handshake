import './hero.css';

export function HeroSection() {
  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          Pre-Sign Token Verification · Solana Mainnet
        </p>
        <h1>
          See the signal <em>before you sign.</em>
        </h1>
        <p className="subtitle">
          Verify any canonical Solana mint before tokens move. Handshake cross-checks CoinGecko market context, Helius
          on-chain authorities, and an exact-byte SPL transfer builder before your wallet prompts to sign.
        </p>

        <div className="hero-actions">
          <a className="hero-cta-primary" href="#check">
            Inspect a mint <span aria-hidden="true">→</span>
          </a>
          <a className="hero-cta-secondary" href="#pricing">
            API &amp; Pricing
          </a>
        </div>

        <div className="hero-trust-row">
          <span>
            <i>✓</i> Read-only lookup
          </span>
          <span>
            <i>✓</i> Zero private keys
          </span>
          <span>
            <i>✓</i> Exact-byte SPL tx guard
          </span>
        </div>
      </div>

      <aside className="hero-preview" aria-label="Signal comparison preview">
        <div className="hero-preview-head">
          <span>Signal Card Engine</span>
          <span>Live Scoring Rules</span>
        </div>

        <div className="preview-item">
          <div className="preview-meta">
            <strong>Bonk · BONK</strong>
            <small>Revoked mint &amp; freeze · CoinGecko × Helius</small>
          </div>
          <span className="pill pill-genuine">Genuine · 100</span>
        </div>

        <div className="preview-item">
          <div className="preview-meta">
            <strong>USD Coin · USDC</strong>
            <small>Active issuer mint &amp; freeze · $1.00</small>
          </div>
          <span className="pill pill-risk">Caution · 40</span>
        </div>

        <div className="preview-item">
          <div className="preview-meta">
            <strong>N0AF · Lookalike</strong>
            <small>Registry match · GGfr…WEZr</small>
          </div>
          <span className="pill pill-danger">Lookalike Risk</span>
        </div>

        <div className="hero-preview-foot">
          <span>GET /api/signal/:mint</span>
          <span>30 req/min public</span>
        </div>
      </aside>
    </section>
  );
}
