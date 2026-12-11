'use client';

import { useEffect, useState } from 'react';
import './hero.css';
import { WATCHLIST_TOKENS } from '../../lib/handshake-content';
import { shorten } from '../../lib/format';

interface HeroSectionProps {
  onInspectMint: (mint: string) => void;
  onOpenHowItWorks: () => void;
}

const HERO_WORDS = ['token', 'mint', 'transfer'] as const;
const SPOTLIGHT_ORDER = [0, 3, 4] as const; // BONK (Genuine), USDC (Caution), N0AF (Lookalike)

export function HeroSection({ onInspectMint, onOpenHowItWorks }: HeroSectionProps) {
  const [wordIdx, setWordIdx] = useState(0);
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % HERO_WORDS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, []);

  const featured = WATCHLIST_TOKENS[SPOTLIGHT_ORDER[spotlightIdx]];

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
            superteam × coingecko trading track · solana mainnet
          </p>

          <h1>
            verify every <span className="hero-cycle-word">{HERO_WORDS[wordIdx]}</span>{' '}
            <br />
            before you sign.
          </h1>

          <p className="hero-subtitle">
            cross-check coingecko market context, solana on-chain mint &amp; freeze authorities, and exact-byte spl
            transfer guards before approving any transaction.
          </p>

          <div className="hero-cta-row">
            <a className="ember-btn" href="#check">
              inspect a mint <span aria-hidden="true">→</span>
            </a>
            <button type="button" className="ghost-pill-btn" onClick={onOpenHowItWorks}>
              how it works
            </button>
          </div>

          <div className="hero-sponsors-strip" aria-label="Integrated ecosystem partners">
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
              <span>Solana Mainnet</span>
            </a>
            <a
              href="https://superteam.fun"
              target="_blank"
              rel="noreferrer noopener"
              className="sponsor-badge"
            >
              <i className="superteam-dot" aria-hidden="true" />
              <span>Superteam Track</span>
            </a>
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
          >
            {featured.symbol.slice(0, 3)}
          </button>
          <div className="spotlight-identity">
            <span className="spotlight-eyebrow">FEATURED CHECK · CLICK TO CYCLE</span>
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
