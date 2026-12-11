import type { Metadata } from 'next';
import { Navbar } from '../../components/navbar/Navbar';
import { PitchDeckClient } from '../../components/pitch/PitchDeckClient';
import { SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';

export const metadata: Metadata = {
  title: 'Pitch Deck — handshake',
  description:
    'Investor and hackathon pitch deck for Handshake: 100/100 fail-closed Solana token verification, CoinGecko API integration, Token-2022 transfer guards, Ed25519 SIWS, and Mainnet USDC billing.'
};

export default function PitchPage() {
  return (
    <main className="shell" id="top">
      <Navbar />
      <PitchDeckClient />
      <SiteFooter />
    </main>
  );
}
