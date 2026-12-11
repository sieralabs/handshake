import { Suspense } from 'react';
import { DashboardClient } from '../../components/dashboard/DashboardClient';

export const metadata = {
  title: 'Developer Console — handshake',
  description: 'Sign in with Solana, issue Handshake Signal API keys, inspect usage, and upgrade with Mainnet USDC.'
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<main className="shell"><p style={{ padding: '48px 0' }}>Loading Developer Console…</p></main>}>
      <DashboardClient />
    </Suspense>
  );
}
