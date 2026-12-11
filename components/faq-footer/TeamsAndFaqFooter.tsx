'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import './faq-footer.css';
import { FAQS } from '../../lib/handshake-content';

interface TeamsAndFaqFooterProps {
  onOpenHowItWorks: () => void;
}

export function TeamsAndFaqFooter({ onOpenHowItWorks }: TeamsAndFaqFooterProps) {
  const [openFaq, setOpenFaq] = useState<string | null>(FAQS[0].q);
  const [moreOpen, setMoreOpen] = useState(false);
  const sheetDialogRef = useRef<HTMLDialogElement | null>(null);
  const sheetCloseRef = useRef<HTMLButtonElement | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const dialog = sheetDialogRef.current;
    if (!dialog) return;
    if (moreOpen) {
      if (!dialog.open) dialog.showModal();
      sheetCloseRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
      moreBtnRef.current?.focus();
    }
  }, [moreOpen]);

  return (
    <>
      <section className="team-cta">
        <div>
          <p className="card-kicker">OPEN-SOURCE VERIFICATION STACK</p>
          <h2>build pre-sign trust into every wallet transfer.</h2>
          <p>audit the risk engine, lookalike registry, and spl transfer builder on github, or email our team.</p>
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
          <p className="section-label">05 · COMMON QUESTIONS</p>
          <h2 id="faq-title">questions before you inspect</h2>
          <p className="faq-sub">transparent documentation of custody boundaries, authority scoring, and live feeds.</p>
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
          <a href="https://superteam.fun" target="_blank" rel="noreferrer noopener" className="footer-badge-pill">
            <span className="superteam-badge-dot" aria-hidden="true" />
            <span>Superteam × CoinGecko Track</span>
          </a>
        </div>

        <div className="footer-bar">
          <div className="footer-left">
            <span>handshake © 2026 · siera labs.</span>
            <span className="footer-built-accent">built on solana × coingecko × superteam</span>
          </div>

          <div className="footer-links">
            <Link href="/dashboard">console</Link>
            <a href="#rules">rules</a>
            <a href="/api/health" target="_blank" rel="noreferrer noopener">
              api health
            </a>
            <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a>
            <a href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
              github.com/sieralabs/handshake
            </a>
          </div>
        </div>
      </footer>

      <dialog
        ref={sheetDialogRef}
        className="dock-sheet"
        aria-label="More navigation links"
        onCancel={(e) => {
          e.preventDefault();
          setMoreOpen(false);
        }}
        onClick={(e) => {
          if (e.target === sheetDialogRef.current) setMoreOpen(false);
        }}
      >
        {moreOpen && (
          <div className="dock-sheet-inner">
            <div className="dock-sheet-head">
              <strong>more on handshake</strong>
              <button ref={sheetCloseRef} type="button" className="mini-btn" onClick={() => setMoreOpen(false)}>
                close
              </button>
            </div>
            <div className="dock-sheet-links">
              <a href="#rules" onClick={() => setMoreOpen(false)}>
                verification rules matrix
              </a>
              <a href="#surfaces" onClick={() => setMoreOpen(false)}>
                coingecko × solana × superteam
              </a>
              <a href="#faq" onClick={() => setMoreOpen(false)}>
                common questions
              </a>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenHowItWorks();
                }}
              >
                how handshake works
              </button>
              <a
                href="https://github.com/sieralabs/handshake"
                target="_blank"
                rel="noreferrer noopener"
                onClick={() => setMoreOpen(false)}
              >
                github repo ↗
              </a>
            </div>
          </div>
        )}
      </dialog>

      <nav className="mobile-dock" aria-label="Mobile quick navigation">
        <a href="#check" className="dock-tab">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <span>inspect</span>
        </a>
        <a href="#markets" className="dock-tab">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <path d="M4 18h16M6 14l4-5 4 3 4-6" />
          </svg>
          <span>markets</span>
        </a>
        <Link href="/dashboard" className="dock-tab dock-tab-accent">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <rect x="4" y="5" width="16" height="14" rx="3" />
            <path d="M8 12h4m-2-2v4M15.5 12h.01" />
          </svg>
          <span>console</span>
        </Link>
        <a href="#pricing" className="dock-tab">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <rect x="3" y="6" width="18" height="12" rx="2" />
            <path d="M3 10h18" />
          </svg>
          <span>pricing</span>
        </a>
        <button
          ref={moreBtnRef}
          type="button"
          className="dock-tab"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <rect x="4" y="4" width="6" height="6" rx="1.5" />
            <rect x="14" y="4" width="6" height="6" rx="1.5" />
            <rect x="4" y="14" width="6" height="6" rx="1.5" />
            <rect x="14" y="14" width="6" height="6" rx="1.5" />
          </svg>
          <span>more</span>
        </button>
      </nav>
    </>
  );
}
