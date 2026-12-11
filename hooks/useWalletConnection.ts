'use client';

import { useEffect, useState } from 'react';
import { connectWallet, type WalletAccountLike, type WalletSelection } from '../lib/solana/wallet';

interface WalletEventsFeature {
  on(event: 'change', listener: (props: { accounts?: readonly WalletAccountLike[] }) => void): () => void;
}

export function useWalletConnection() {
  const [wallet, setWallet] = useState<WalletSelection | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  useEffect(() => {
    if (!wallet) return;
    const events = wallet.wallet.features['standard:events'] as WalletEventsFeature | undefined;
    if (!events?.on) return;
    return events.on('change', ({ accounts }) => {
      if (!accounts) return;
      const account = accounts.find((candidate) =>
        (candidate.chains ?? []).some((chain) => chain === 'solana' || chain.startsWith('solana:'))
      );
      setWallet(account ? { wallet: wallet.wallet, account } : null);
    });
  }, [wallet]);

  async function connect() {
    setConnecting(true);
    setWalletError(null);
    setWallet(null);
    try {
      const selection = await connectWallet();
      if (!selection) {
        setWalletError('No compatible Solana wallet found. Install Phantom or Solflare.');
        return;
      }
      setWallet(selection);
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : 'Wallet connection failed. Try again.';
      setWalletError(msg);
    } finally {
      setConnecting(false);
    }
  }

  return { wallet, connecting, walletError, connect };
}
