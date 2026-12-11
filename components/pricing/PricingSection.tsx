import Link from 'next/link';
import './pricing.css';
import { PRICING, REVENUE_STREAMS } from '../../lib/handshake-content';

export function PricingSection() {
  return (
    <section className="pricing-section" id="pricing" aria-labelledby="pricing-title">
      <div className="section-intro">
        <div>
          <p className="section-label">04 · BUSINESS MODEL &amp; API ACCESS</p>
          <h2 id="pricing-title">Free to inspect. Paid for scale.</h2>
        </div>
        <p className="section-helper">
          public token checks stay free for every user; teams scale with metered api keys settled natively via
          solana mainnet usdc.
        </p>
      </div>

      <div className="revenue-grid" aria-label="Revenue architecture">
        {REVENUE_STREAMS.map((item) => (
          <article key={item.stream} className="revenue-card">
            <div className="revenue-top">
              <span className="revenue-badge">{item.stream}</span>
              <span className="revenue-model">{item.model}</span>
            </div>
            <h3>{item.title}</h3>
            <p className="revenue-summary">{item.summary}</p>
            <ul>
              {item.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <div className="revenue-buyer">{item.buyer}</div>
          </article>
        ))}
      </div>

      <div className="console-banner">
        <div>
          <strong>Solana Wallet Console &amp; Mainnet USDC Billing</strong>
          <p>
            Authenticate with cryptographic Ed25519 Sign-In With Solana on /dashboard to issue free Explorer keys,
            activate a 14-day Pro trial, or upgrade instantly via SPL USDC.
          </p>
        </div>
        <Link href="/dashboard" className="ember-btn">
          open developer console →
        </Link>
      </div>

      <div className="pricing-grid">
        {PRICING.map((tier) => (
          <article key={tier.name} className={`pricing-card ${tier.featured ? 'featured' : ''}`}>
            <div className="pricing-card-top">
              <h3>{tier.name}</h3>
              <span className={`tier-badge ${tier.featured ? 'tier-ember' : 'tier-muted'}`}>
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
  );
}
