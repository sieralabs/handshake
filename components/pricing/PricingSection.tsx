import './pricing.css';
import { PRICING } from '../../lib/handshake-content';

export function PricingSection() {
  return (
    <>
      <section className="provenance-bar" aria-label="Provenance">
        <span>PROVENANCE</span>
        <strong>CoinGecko</strong>
        <i>×</i>
        <strong>Solana</strong>
        <small>Live token, market, and on-chain evidence returned directly from configured providers.</small>
      </section>

      <section className="pricing-section" id="pricing" aria-labelledby="pricing-title">
        <div className="faq-heading">
          <p className="section-label">03 / PRICING</p>
          <h2 id="pricing-title">Free to inspect. Paid for scale.</h2>
          <p className="section-helper">Paid plans are early access and invoiced directly; contact us to start.</p>
        </div>
        <div className="pricing-grid">
          {PRICING.map((tier) => (
            <article key={tier.name} className={`pricing-card ${tier.featured ? 'featured' : ''}`}>
              <h3>{tier.name}</h3>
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
              <a className={tier.featured ? 'team-btn-primary' : 'team-btn-secondary'} href={tier.cta.href}>
                {tier.cta.label}
              </a>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
