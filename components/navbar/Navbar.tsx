'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import './navbar.css';
import { shorten } from '../../lib/format';
import { walletAddress, type WalletSelection } from '../../lib/solana/wallet';

interface NavbarProps {
  wallet?: WalletSelection | null;
  connecting?: boolean;
  onConnect?: () => void;
  onOpenSearch?: () => void;
}

export function Navbar({ wallet = null, connecting = false, onConnect, onOpenSearch }: NavbarProps) {
  const pathname = usePathname();
  const onHome = pathname === '/';
  const connectedAddress = wallet ? walletAddress(wallet) ?? wallet.account.address : null;

  useEffect(() => {
    if (!onOpenSearch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        onOpenSearch();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onOpenSearch]);

  const logoMark = (
    <>
      <span className="logo-flame" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="rgba(255,150,64,0.14)" stroke="rgba(255,150,64,0.65)" strokeWidth="1.4" />
          <path d="M8.5 14.5L12 11L15.5 14.5M8.5 9.5H15.5" stroke="#ff9640" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="logo-word">
        handshake<span className="logo-dot">.</span>
      </span>
    </>
  );

  return (
    <header className="topbar-wrap">
      <nav className="topbar" aria-label="Primary navigation">
        <div className="brand-group">
          {onHome ? (
            <a className="logo" href="#top" aria-label="handshake home">
              {logoMark}
            </a>
          ) : (
            <Link className="logo" href="/" aria-label="handshake home">
              {logoMark}
            </Link>
          )}

          <div className="nav-links">
            {onHome ? (
              <a href="#check" className="nav-item is-active">
                inspect
              </a>
            ) : (
              <Link href="/#check" className="nav-item">
                inspect
              </Link>
            )}
            <Link href="/architecture" className={`nav-item ${pathname === '/architecture' ? 'is-active' : ''}`}>
              architecture
            </Link>
            <Link href="/docs" className={`nav-item ${pathname === '/docs' ? 'is-active' : ''}`}>
              docs
            </Link>
            <Link href="/pitch" className={`nav-item ${pathname === '/pitch' ? 'is-active' : ''}`}>
              pitch deck
            </Link>
            {onHome ? (
              <a href="#pricing" className="nav-item">
                pricing
              </a>
            ) : (
              <Link href="/#pricing" className="nav-item">
                pricing
              </Link>
            )}
          </div>
        </div>

        <div className="top-actions">
          {onOpenSearch && (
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
          )}

          <Link className="ghost-nav-pill" href="/dashboard">
            dashboard
          </Link>

          {onConnect ? (
            <button
              type="button"
              className={`connect-button ${connectedAddress ? 'is-connected' : ''}`}
              onClick={onConnect}
              disabled={connecting}
            >
              {connectedAddress && <span className="wallet-dot" aria-hidden="true" />}
              {connecting ? 'Connecting…' : connectedAddress ? shorten(connectedAddress) : 'Connect wallet'}
            </button>
          ) : onHome ? (
            <a className="nav-ember-pill" href="#check">
              inspect mint
            </a>
          ) : (
            <Link className="nav-ember-pill" href="/#check">
              inspect mint
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
