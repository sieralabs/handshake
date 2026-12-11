'use client';

import Link from 'next/link';
import './navbar.css';
import { shorten } from '../../lib/format';
import { walletAddress, type WalletSelection } from '../../lib/solana/wallet';

interface NavbarProps {
  wallet: WalletSelection | null;
  connecting: boolean;
  onConnect: () => void;
}

export function Navbar({ wallet, connecting, onConnect }: NavbarProps) {
  const connectedAddress = wallet ? walletAddress(wallet) ?? wallet.account.address : null;

  return (
    <header className="topbar-wrap">
      <nav className="topbar" aria-label="Primary navigation">
        <div className="brand-group">
          <a className="logo" href="#top" aria-label="handshake home">
            <span className="logo-mark">h</span>
            <span>handshake</span>
          </a>
          <span className="product-badge">Solana Mainnet</span>
        </div>

        <div className="nav-links">
          <a href="#check">Inspector</a>
          <a href="#lanes">Verification</a>
          <a href="#pricing">API &amp; Pricing</a>
          <Link href="/dashboard">Console</Link>
          <a href="#faq">FAQ</a>
        </div>

        <div className="top-actions">
          <Link className="nav-pill" href="/dashboard">
            Console
          </Link>
          <a className="nav-pill" href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
            GitHub ↗
          </a>
          <button
            type="button"
            className={`connect-button ${connectedAddress ? 'is-connected' : ''}`}
            onClick={onConnect}
            disabled={connecting}
          >
            {connectedAddress && <span className="wallet-dot" aria-hidden="true" />}
            {connecting ? 'Connecting…' : connectedAddress ? shorten(connectedAddress) : 'Connect wallet'}
          </button>
        </div>
      </nav>
    </header>
  );
}
