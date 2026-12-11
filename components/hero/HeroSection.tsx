import './hero.css';

export function HeroSection() {
  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          Decision support for Solana token transfers
        </p>
        <h1>See the signal before you sign.</h1>
        <p className="subtitle">
          Verify any Solana mint before it moves. Handshake combines token identity, CoinGecko market context, and
          Helius on-chain authority checks in one calm decision card.
        </p>
        <div className="hero-trust-row">
          <span>
            <i>✓</i> Inspect before you sign
          </span>
          <span>
            <i>✓</i> Zero private keys
          </span>
          <span>
            <i>✓</i> CoinGecko × Solana live evidence
          </span>
        </div>
      </div>

      <aside className="hero-preview" aria-label="Signal comparison preview">
        <div className="hero-preview-head">
          <span>Signal Card Preview</span>
          <span>Mainnet</span>
        </div>
        <div className="preview-item">
          <div>
            <strong>USD Coin · USDC</strong>
            <small>Active authorities · CoinGecko × Solana · $1.00</small>
          </div>
          <span className="pill pill-risk">Caution · 40</span>
        </div>
        <div className="preview-item">
          <div>
            <strong>Lookalike / Thin Mint</strong>
            <small>Active mint authority · Symbol mismatch</small>
          </div>
          <span className="pill pill-risk">Caution · 40</span>
        </div>
        <div className="preview-item">
          <div>
            <strong>Unverified Address</strong>
            <small>Missing market &amp; asset evidence</small>
          </div>
          <span className="pill pill-unknown">Unknown</span>
        </div>
      </aside>
    </section>
  );
}
