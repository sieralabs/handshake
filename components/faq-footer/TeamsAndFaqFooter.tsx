'use client';

import { useState } from 'react';
import './faq-footer.css';
import { FAQS } from '../../lib/handshake-content';

export function TeamsAndFaqFooter() {
  const [openFaq, setOpenFaq] = useState<string | null>(FAQS[0].q);

  return (
    <>
      <section className="team-cta">
        <div>
          <p className="card-kicker">OPEN-SOURCE VERIFICATION STACK</p>
          <h2>
            Build pre-sign trust <em>into every wallet transfer.</em>
          </h2>
          <p>Audit the risk engine, lookalike registry, and SPL transfer builder on GitHub, or email our team.</p>
        </div>
        <div className="team-actions">
          <a className="team-btn-primary" href="mailto:hello@sieralabs.com">
            hello@sieralabs.com ↗
          </a>
          <a
            className="team-btn-secondary"
            href="https://github.com/sieralabs/handshake"
            target="_blank"
            rel="noreferrer noopener"
          >
            GitHub Repo ↗
          </a>
        </div>
      </section>

      <section className="faq-section" id="faq" aria-labelledby="faq-title">
        <div className="faq-heading">
          <p className="section-label">FAQ</p>
          <h2 id="faq-title">Questions before you inspect</h2>
        </div>
        <div className="faq-list">
          {FAQS.map((item) => {
            const isOpen = openFaq === item.q;
            return (
              <details
                key={item.q}
                open={isOpen}
                onToggle={(e) => {
                  const target = e.currentTarget;
                  if (target.open) setOpenFaq(item.q);
                  else if (openFaq === item.q) setOpenFaq(null);
                }}
              >
                <summary aria-expanded={isOpen}>
                  {item.q}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{item.a}</p>
              </details>
            );
          })}
        </div>
      </section>

      <footer>
        <span>Siera Labs · Clearer signal for careful transfers</span>
        <span className="footer-rule" />
        <a href="/api/health" target="_blank" rel="noreferrer noopener">
          API Health
        </a>
        <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a>
        <a href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
          github.com/sieralabs/handshake
        </a>
        <span>HANDSHAKE / 2026</span>
      </footer>
    </>
  );
}
