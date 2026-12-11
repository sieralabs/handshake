import Link from 'next/link';
import type { Metadata } from 'next';
import { Navbar } from '../../components/navbar/Navbar';
import { EcosystemAndRulesSection } from '../../components/ecosystem/EcosystemAndRulesSection';
import { FaqAccordion, SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';
import '../../components/architecture/architecture.css';

export const metadata: Metadata = {
  title: 'Architecture & Guardrails — handshake',
  description:
    'How CoinGecko API market telemetry, Solana on-chain authorities, Token-2022 transfer guards, Ed25519 SIWS, and Mainnet USDC billing work inside Handshake.'
};

export default function ArchitecturePage() {
  return (
    <main className="shell" id="top">
      <Navbar />

      <section className="arch-hero" aria-labelledby="arch-page-title">
        <p className="hero-kicker">
          <span className="eyebrow-dot" />
          technical architecture · coingecko api × solana
        </p>
        <h1 id="arch-page-title">
          how coingecko &amp; solana power every check.
        </h1>
        <p className="arch-hero-sub">
          complete endpoint map, deterministic authority scoring deductions, token-2022 transfer guards, and non-custodial
          settlement boundaries verified on mainnet.
        </p>
        <div className="arch-hero-actions">
          <Link href="/#check" className="ember-btn">
            ← try live inspector
          </Link>
          <Link href="/dashboard" className="ghost-pill-btn">
            open developer console →
          </Link>
        </div>
      </section>

      <EcosystemAndRulesSection />
      <FaqAccordion />
      <SiteFooter />
    </main>
  );
}
