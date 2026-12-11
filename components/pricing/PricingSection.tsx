import Link from 'next/link';
import './pricing.css';
import { PRICING } from '../../lib/handshake-content';

export function PricingSection() {
  return (
    <section className="pricing-section" id="pricing" aria-labelledby="pricing-title">
      <div className="section-intro">
        <div>
          <p className="section-label">API ACCESS &amp; TIERS</p>
          <h2 id="pricing-title">Free to inspect. Paid for scale.</h2>
        </div>
        <p className="section-helper">
          issue self-serve keys or upgrade via solana mainnet usdc in the{' '}
          <Link href="/dashboard" className="pricing-inline-link">
            developer console
          </Link>
          .
        </p>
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
