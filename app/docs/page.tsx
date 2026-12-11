import type { Metadata } from 'next';
import { Navbar } from '../../components/navbar/Navbar';
import { DocsShell } from '../../components/docs/DocsShell';
import { SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';

export const metadata: Metadata = {
  title: 'Docs — handshake',
  description:
    'Documentation for Handshake: pre-sign Solana mint verification, Token-2022 permanent delegate safety, CoinGecko market telemetry, Signal API, and Mainnet USDC Console billing.'
};

export default function DocsPage() {
  return (
    <main className="shell" id="top">
      <Navbar />
      <DocsShell />
      <SiteFooter />
    </main>
  );
}
