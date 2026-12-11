'use client';

import './navbar.css';
import { shorten } from '../../lib/format';
import { walletAddress, type WalletSelection } from '../../lib/solana/wallet';

interface NavbarProps {
  wallet: WalletSelection | null;
  connecting: boolean;
  onConnect: () => void;
}

export function Navbar({ wallet, connecting, onConnect }: NavbarProps) {
  return (
    <nav className="topbar" aria-label="Primary navigation">
      <a className="logo" href="#top" aria-label="handshake home">
        <span className="logo-mark">h</span>
        handshake
      </a>
      <span className="product-name">Token Trust Intelligence</span>
      <div className="top-actions">
        <a className="nav-pill" href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
          GitHub ↗
        </a>
        <button className="connect-button" onClick={onConnect} disabled={connecting}>
          {connecting ? 'Connecting…' : wallet ? shorten(walletAddress(wallet) ?? wallet.account.address) : 'Connect wallet'}
        </button>
      </div>
    </nav>
  );
}
