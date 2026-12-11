'use client';

import { useEffect, useState } from 'react';
import './hero.css';
import { WATCHLIST_TOKENS } from '../../lib/handshake-content';
import { shorten } from '../../lib/format';

interface HeroSectionProps {
  onInspectMint: (mint: string) => void;
  onOpenHowItWorks: () => void;
}

const HERO_WORDS = ['lookalike', 'copycat', 'clawback'] as const;
const SPOTLIGHT_ORDER = [0, 4, 3] as const; // BONK (Genuine), N0AF (Lookalike), USDC (Caution)

export function HeroSection({ onInspectMint, onOpenHowItWorks }: HeroSectionProps) {
  const [wordIdx, setWordIdx] = useState(0);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [quickMint, setQuickMint] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % HERO_WORDS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, []);

  const featured = WATCHLIST_TOKENS[SPOTLIGHT_ORDER[spotlightIdx]];

  function runQuickInspect(targetMint: string) {
    const trimmed = targetMint.trim() || WATCHLIST_TOKENS[0].mint;
    onInspectMint(trimmed);
    const el = document.getElementById('lanes') ?? document.getElementById('check');
    el?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <section className="hero-stage-shell" aria-label="Hero showcase">
      <div className="hero-banner">
        <div className="hero-art-backdrop" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/hero-sentinel.jpg" alt="" className="hero-art-img" />
          <div className="hero-art-fade" />
        </div>

        <div className="hero-copy-col">
          <p className="hero-kicker">
            <span className="eyebrow-dot" />
            confirm before you sign · deterministic pre-sign check
          </p>

          <h1>
            real token or <span className="hero-cycle-word">{HERO_WORDS[wordIdx]}</span>?{' '}
            <br />
            check before you sign.
          </h1>

          <p className="hero-subtitle">
            Scammers clone token names, logos, and lookalike addresses—while Token-2022 permanent delegates let issuers
            pull tokens back after delivery. Paste any Solana mint below for an instant authority, spoof, and market
            verdict.
          </p>

          <form
            className="hero-quick-check"
            onSubmit={(e) => {
              e.preventDefault();
              runQuickInspect(quickMint);
            }}
          >
            <input
              type="text"
              value={quickMint}
              onChange={(e) => setQuickMint(e.target.value)}
              placeholder="Paste Solana mint address (or leave blank for BONK)…"
              aria-label="Quick inspect Solana mint address"
            />
            <button type="submit" className="ember-btn">
              Inspect Live <span aria-hidden="true">→</span>
            </button>
          </form>

          <div className="hero-cta-row">
            <span className="sponsors-label">try live:</span>
            <button
              type="button"
              className="hero-sample-pill"
              onClick={() => runQuickInspect(WATCHLIST_TOKENS[0].mint)}
            >
              BONK (100)
            </button>
            <button
              type="button"
              className="hero-sample-pill"
              onClick={() => runQuickInspect(WATCHLIST_TOKENS[3].mint)}
            >
              USDC (Issuer Auth)
            </button>
            <button
              type="button"
              className="hero-sample-pill"
              onClick={() => runQuickInspect(WATCHLIST_TOKENS[4].mint)}
            >
              Demo Lookalike
            </button>
            <button type="button" className="ghost-pill-btn hero-how-btn" onClick={onOpenHowItWorks}>
              how it works
            </button>
          </div>

          <div className="hero-sponsors-strip" aria-label="Integrated ecosystem stack">
            <span className="sponsors-label">powered by</span>
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer noopener"
              className="sponsor-badge"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/coingecko-mark.svg" alt="" width={16} height={16} />
              <span>CoinGecko API</span>
            </a>
            <a
              href="https://solana.com"
              target="_blank"
              rel="noreferrer noopener"
              className="sponsor-badge"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/solana-mark.png" alt="" width={15} height={15} />
              <span>Solana SPL &amp; Token-2022</span>
            </a>
            <span className="sponsor-badge">
              <i className="superteam-dot" aria-hidden="true" />
              <span>Ed25519 SIWS &amp; USDC</span>
            </span>
          </div>
        </div>
      </div>

      <div className="featured-spotlight" role="region" aria-label="Featured verification check">
        <div className="spotlight-left">
          <button
            type="button"
            className="spotlight-cycle-btn"
            onClick={() => setSpotlightIdx((prev) => (prev + 1) % SPOTLIGHT_ORDER.length)}
            title="Cycle featured token check"
            aria-label={`Cycle benchmark token (currently ${featured.name})`}
          >
            {featured.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={featured.logoUrl} alt="" className="spotlight-token-img" />
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l8 4v5c0 5-3.4 8.7-8 9.9-4.6-1.2-8-4.9-8-9.9V7l8-4z" />
                <path d="M12 8v4m0 4h.01" />
              </svg>
            )}
          </button>
          <div className="spotlight-identity">
            <span className="spotlight-eyebrow">SAMPLE BENCHMARK · CLICK TO CYCLE</span>
            <div className="spotlight-name-row">
              <strong>{featured.name}</strong>
              <span className="spotlight-ticker">${featured.symbol}</span>
              <span className={`verdict-chip chip-${featured.category}`}>{featured.badge}</span>
            </div>
          </div>
        </div>

        <div className="spotlight-metrics">
          <div>
            <span>VERDICT</span>
            <strong className={`metric-${featured.category}`}>{featured.verdictLabel}</strong>
          </div>
          <div>
            <span>SCORE RULE</span>
            <strong>{featured.expectedScore !== null ? `${featured.expectedScore} / 100` : 'Fail-closed'}</strong>
          </div>
          <div>
            <span>AUTHORITIES</span>
            <strong>{featured.authorities}</strong>
          </div>
          <div>
            <span>CANONICAL MINT</span>
            <code>{shorten(featured.mint)}</code>
          </div>
        </div>

        <div className="spotlight-actions">
          <button
            type="button"
            className="ember-btn spotlight-inspect-btn"
            onClick={() => {
              onInspectMint(featured.mint);
              const el = document.getElementById('check');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            inspect <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
    </section>
  );
}
