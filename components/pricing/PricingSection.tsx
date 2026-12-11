import Link from 'next/link';
import './pricing.css';
import { PRICING } from '../../lib/handshake-content';

export function PricingSection() {
  return (
    <>
      <section className="provenance-bar" aria-label="Provenance">
        <span>PROVENANCE</span>
        <strong>CoinGecko</strong>
        <i>×</i>
        <strong>Helius Solana RPC</strong>
        <small>Live token, market, and on-chain evidence returned directly from configured server providers.</small>
      </section>

      <section className="pricing-section" id="pricing" aria-labelledby="pricing-title">
        <div className="pricing-heading">
          <p className="section-label">API ACCESS &amp; TIERS</p>
          <h2 id="pricing-title">
            Free to inspect. <em>Paid for scale.</em>
          </h2>
          <p className="section-helper">
            Sign in with your Solana wallet in the Developer Console to issue Explorer keys, activate a 14-day Pro
            trial, or upgrade via Mainnet USDC.
          </p>
        </div>

        <div className="pricing-grid">
          {PRICING.map((tier) => (
            <article key={tier.name} className={`pricing-card ${tier.featured ? 'featured' : ''}`}>
              <div className="pricing-card-top">
                <h3>{tier.name}</h3>
                <span className="tier-badge tier-live">
                  {tier.name === 'Explorer' ? 'Free Tier' : tier.name === 'Pro' ? '14-Day Trial' : 'Mainnet USDC'}
                </span>
              </div>
              <p className="pricing-price">
                <strong>{tier.price}</strong>
                <span>{tier.period}</span>
              </p>
              <p className="pricing-blurb">{tier.blurb}</p>
              <ul>
                {tier.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <Link className={tier.featured ? 'team-btn-primary' : 'team-btn-secondary'} href={tier.cta.href}>
                {tier.cta.label}
              </Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
