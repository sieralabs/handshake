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
          <p className="card-kicker">04 / FOR TEAMS</p>
          <h2>Build trust into every transfer.</h2>
          <p>Explore the open-source verification engine or contact us about wallet &amp; API integrations.</p>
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

      <section className="faq-section" aria-labelledby="faq-title">
        <div className="faq-heading">
          <p className="section-label">05 / FAQ</p>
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
        <span>A clearer signal for careful transfers</span>
        <span className="footer-rule" />
        <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a>
        <a href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
          github.com/sieralabs/handshake
        </a>
        <span>HANDSHAKE / 2026</span>
      </footer>
    </>
  );
}
