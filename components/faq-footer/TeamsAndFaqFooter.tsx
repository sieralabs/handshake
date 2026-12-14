'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import './faq-footer.css';
import { FAQS } from '../../lib/handshake-content';

export function TeamCtaBanner() {
  return (
    <section className="team-cta">
      <div>
        <p className="card-kicker">OPEN-SOURCE VERIFICATION STACK</p>
        <h2>build pre-sign trust into every wallet transfer.</h2>
        <p>audit the risk engine, lookalike registry, and spl transfer builder on github, or email our team.</p>
      </div>
      <div className="team-actions">
        <a className="team-btn-primary" href="mailto:hello@sieralabs.com">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 7l9 6 9-6" />
          </svg>
          Contact Team
        </a>
        <a
          className="team-btn-secondary"
          href="https://github.com/sieralabs/handshake"
          target="_blank"
          rel="noreferrer noopener"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
          </svg>
          GitHub Repo
        </a>
      </div>
    </section>
  );
}

export function FaqAccordion() {
  const [openFaq, setOpenFaq] = useState<string | null>(FAQS[0].q);

  return (
    <section className="faq-section" id="faq" aria-labelledby="faq-title">
      <div className="faq-heading">
        <p className="section-label">COMMON QUESTIONS</p>
        <h2 id="faq-title">questions before you inspect</h2>
        <p className="faq-sub">custody boundaries, authority deductions, coingecko data, and mainnet usdc billing.</p>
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
  );
}

function DockHashLink({
  onHome,
  hash,
  className,
  children
}: {
  onHome: boolean;
  hash: `#${string}`;
  className: string;
  children: ReactNode;
}) {
  if (onHome) {
    return (
      <a href={hash} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={`/${hash}`} className={className}>
      {children}
    </Link>
  );
}

export function SiteFooter() {
  const pathname = usePathname();
  const onHome = pathname === '/';

  return (
    <>
      <footer className="site-footer">
        <div className="footer-watermark" aria-hidden="true">
          handshake<span>.</span>
        </div>

        <div className="footer-sponsor-row">
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer noopener"
            className="footer-badge-link"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/coingecko-dark.png" alt="CoinGecko API" height={22} />
          </a>
          <a href="https://solana.com" target="_blank" rel="noreferrer noopener" className="footer-badge-pill">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/solana-mark.png" alt="Solana" width={16} height={16} />
            <span>Built on Solana</span>
          </a>
        </div>

        <div className="footer-bar">
          <div className="footer-left">
            <span>handshake © 2026 · siera labs.</span>
            <span className="footer-built-accent">built on solana · powered by coingecko api</span>
          </div>

          <div className="footer-links">
            <Link href="/docs">Docs</Link>
            <a href="/api/docs">Swagger API</a>
            <a href="/api/docs/json">OpenAPI JSON</a>
            <Link href="/sdk-mcp">SDK + MCP</Link>
            <Link href="/architecture">Architecture</Link>
            <Link href="/pitch">Pitch Deck</Link>
            <Link href="/dashboard">Console</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <a href="/api/health" target="_blank" rel="noreferrer noopener">
              API Health
            </a>
            <a className="footer-icon-link" href="mailto:hello@sieralabs.com" aria-label="Contact Siera Labs via email">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 7l9 6 9-6" />
              </svg>
              <span>Contact</span>
            </a>
            <a
              className="footer-icon-link"
              href="https://github.com/sieralabs/handshake"
              target="_blank"
              rel="noreferrer noopener"
              aria-label="Handshake source code on GitHub"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
              </svg>
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </footer>

      <nav className="mobile-dock" aria-label="Mobile quick navigation">
        <DockHashLink onHome={onHome} hash="#check" className="dock-tab">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <span>inspect</span>
        </DockHashLink>
        <Link href="/docs" className={`dock-tab ${pathname === '/docs' ? 'dock-tab-accent' : ''}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          </svg>
          <span>docs</span>
        </Link>
        <Link href="/architecture" className={`dock-tab ${pathname === '/architecture' ? 'dock-tab-accent' : ''}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <rect x="4" y="4" width="7" height="7" rx="1.5" />
            <rect x="13" y="13" width="7" height="7" rx="1.5" />
            <path d="M11 7.5h5.5v5.5M7.5 11v5.5H13" />
          </svg>
          <span>arch</span>
        </Link>
        <Link href="/dashboard" className="dock-tab">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <rect x="4" y="5" width="16" height="14" rx="3" />
            <path d="M8 12h4m-2-2v4M15.5 12h.01" />
          </svg>
          <span>console</span>
        </Link>
        <DockHashLink onHome={onHome} hash="#pricing" className="dock-tab">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <rect x="3" y="6" width="18" height="12" rx="2" />
            <path d="M3 10h18" />
          </svg>
          <span>pricing</span>
        </DockHashLink>
      </nav>
    </>
  );
}
