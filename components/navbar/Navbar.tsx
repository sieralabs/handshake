'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import './navbar.css';
import { shorten } from '../../lib/format';
import { walletAddress, type WalletSelection } from '../../lib/solana/wallet';

interface NavbarProps {
  wallet: WalletSelection | null;
  connecting: boolean;
  onConnect: () => void;
  onOpenSearch: () => void;
  onOpenHowItWorks: () => void;
}

export function Navbar({ wallet, connecting, onConnect, onOpenSearch, onOpenHowItWorks }: NavbarProps) {
  const connectedAddress = wallet ? walletAddress(wallet) ?? wallet.account.address : null;
  const [openMenu, setOpenMenu] = useState<'rules' | 'providers' | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
      if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        setOpenMenu(null);
        onOpenSearch();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onOpenSearch]);

  return (
    <header className="topbar-wrap" ref={navRef}>
      <nav className="topbar" aria-label="Primary navigation">
        <div className="brand-group">
          <a className="logo" href="#top" aria-label="handshake home">
            <span className="logo-flame" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="2" width="20" height="20" rx="6" fill="rgba(255,150,64,0.14)" stroke="rgba(255,150,64,0.65)" strokeWidth="1.4" />
                <path d="M8.5 14.5L12 11L15.5 14.5M8.5 9.5H15.5" stroke="#ff9640" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="logo-word">
              handshake<span className="logo-dot">.</span>
            </span>
          </a>

          <div className="nav-links">
            <a href="#check" className="nav-item">
              inspect
            </a>
            <a href="#markets" className="nav-item">
              markets
            </a>

            <div className="nav-dropdown-wrap">
              <button
                type="button"
                className={`nav-item nav-dropdown-trigger ${openMenu === 'rules' ? 'is-open' : ''}`}
                aria-expanded={openMenu === 'rules'}
                onClick={() => setOpenMenu(openMenu === 'rules' ? null : 'rules')}
              >
                guardrails
                <span aria-hidden="true" className="chevron">
                  ⌄
                </span>
              </button>
              {openMenu === 'rules' && (
                <div className="nav-dropdown-panel" role="menu">
                  <div className="dropdown-caption">PRE-SIGN ENGINE</div>
                  <a href="#rules" role="menuitem" onClick={() => setOpenMenu(null)}>
                    <strong>Verification Matrix</strong>
                    <small>Authority deductions &amp; 5 fail-closed signal states</small>
                  </a>
                  <a href="#surfaces" role="menuitem" onClick={() => setOpenMenu(null)}>
                    <strong>CoinGecko × Solana Stack</strong>
                    <small>Live endpoints &amp; Token-2022 permanent delegate checks</small>
                  </a>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenHowItWorks();
                    }}
                  >
                    <strong>How Handshake Works</strong>
                    <small>Inspect, verify bytes, and issue metered API keys</small>
                  </button>
                </div>
              )}
            </div>

            <a href="#pricing" className="nav-item">
              pricing
            </a>

            <div className="nav-dropdown-wrap">
              <button
                type="button"
                className={`nav-item nav-dropdown-trigger ${openMenu === 'providers' ? 'is-open' : ''}`}
                aria-expanded={openMenu === 'providers'}
                onClick={() => setOpenMenu(openMenu === 'providers' ? null : 'providers')}
              >
                explore
                <span aria-hidden="true" className="chevron">
                  ⌄
                </span>
              </button>
              {openMenu === 'providers' && (
                <div className="nav-dropdown-panel" role="menu">
                  <div className="dropdown-caption">COINGECKO × SOLANA × SUPERTEAM</div>
                  <a href="#surfaces" role="menuitem" onClick={() => setOpenMenu(null)}>
                    <strong>Ecosystem Stack</strong>
                    <small>CoinGecko API telemetry &amp; Solana settlement architecture</small>
                  </a>
                  <Link href="/dashboard" role="menuitem" onClick={() => setOpenMenu(null)}>
                    <strong>Developer Console</strong>
                    <small>Solflare SIWS keys &amp; Mainnet USDC billing</small>
                  </Link>
                  <a href="#faq" role="menuitem" onClick={() => setOpenMenu(null)}>
                    <strong>Common Questions</strong>
                    <small>Custody, authorities &amp; CoinGecko attribution</small>
                  </a>
                  <a
                    href="https://github.com/sieralabs/handshake"
                    target="_blank"
                    rel="noreferrer noopener"
                    role="menuitem"
                    onClick={() => setOpenMenu(null)}
                  >
                    <strong>GitHub Repository ↗</strong>
                    <small>Open-source Next.js &amp; SPL verifier stack</small>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="search-icon-btn"
            aria-label="Search mints"
            title="Search mints (/)"
            onClick={onOpenSearch}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
          </button>

          <Link className="ghost-nav-pill" href="/dashboard">
            dashboard
          </Link>

          <button
            type="button"
            className={`connect-button ${connectedAddress ? 'is-connected' : ''}`}
            onClick={onConnect}
            disabled={connecting}
          >
            {connectedAddress && <span className="wallet-dot" aria-hidden="true" />}
            {connecting ? 'Connecting…' : connectedAddress ? shorten(connectedAddress) : 'Connect wallet'}
          </button>

          <a className="nav-ember-pill" href="#check">
            inspect mint
          </a>
        </div>
      </nav>
    </header>
  );
}
