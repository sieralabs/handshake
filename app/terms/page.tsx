import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '../../components/navbar/Navbar';
import { SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';
import '../../components/docs/legal.css';

export const metadata: Metadata = {
  title: 'Terms of Use — handshake',
  description: 'Terms of use for Handshake pre-sign Solana token verification, Signal API, and Mainnet USDC Developer Console.'
};

export default function TermsPage() {
  return (
    <main className="shell" id="top">
      <Navbar />

      <article className="legal-shell">
        <h1>the terms.</h1>
        <p className="legal-updated">
          interim terms, updated 11 december 2026. if you use handshake, the web inspector, or the signal api, these
          terms apply.
        </p>

        <h2>who runs handshake</h2>
        <p>
          handshake is built and operated by <strong>Siera Labs</strong>. questions, bug reports, or legal inquiries
          can be sent to <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a> or opened at{' '}
          <a href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
            github.com/sieralabs/handshake
          </a>
          .
        </p>

        <h2>what handshake is</h2>
        <p>
          handshake is a non-custodial token verification interface and exact-byte SPL transfer builder for Solana. we
          never hold your private keys, never custody user funds, and cannot intercept, pause, or reverse any signed
          Solana transaction once submitted to the network.
        </p>

        <h2>what verification scores mean</h2>
        <p>
          Signal Reports combine CoinGecko market telemetry, Helius / Solana RPC on-chain state (Mint Authority, Freeze
          Authority, Token-2022 extensions, and holder concentration), and a deterministic lookalike registry. Verdicts (
          <code>Genuine</code>, <code>Caution</code>, <code>LookalikeRisk</code>, <code>Unknown</code>) are automated
          technical indicators—not financial, legal, or security guarantees. Always double-check exact addresses before
          approving any wallet signature.
        </p>

        <h2>api keys &amp; mainnet usdc billing</h2>
        <ul>
          <li>
            <strong>Explorer (0 USDC) &amp; Pro Trial (0 USDC / 14d):</strong> provisioned self-serve via cryptographic
            Ed25519 Sign-In With Solana messages in <Link href="/dashboard">/dashboard</Link>.
          </li>
          <li>
            <strong>Paid upgrades (Pro 10 USDC / mo, Institutional 50 USDC / mo):</strong> settled directly on Solana
            Mainnet-Beta in SPL USDC to the Siera Labs treasury with an intent-bound memo. Confirmed on-chain transfers
            are final and non-refundable.
          </li>
          <li>
            <strong>Rate limits &amp; quotas:</strong> API keys carry per-wallet rate limits (<code>30 / 300 / 1,500 RPM</code>)
            and monthly quotas enforced in SQLite across key rotations. Automated abuse or limit evasion may result in
            key revocation.
          </li>
        </ul>

        <h2>no formal audit &amp; mit open source</h2>
        <p>
          handshake is open-source software released under the MIT License and has not undergone a third-party smart
          contract or security firm audit yet. the service is provided &ldquo;as is&rdquo; without warranties of uptime,
          completeness, or upstream provider availability (CoinGecko, Helius, or public Solana RPC nodes).
        </p>

        <h2>who can use handshake</h2>
        <p>
          you may use handshake only if lawful in your jurisdiction and solely for legitimate pre-sign risk screening,
          research, and authorized Solana transfers.
        </p>

        <div className="legal-back-row">
          <Link href="/privacy" className="ghost-pill-btn">
            Read Privacy Notice →
          </Link>
          <Link href="/docs" className="ghost-pill-btn">
            Browse Docs →
          </Link>
          <Link href="/#check" className="ember-btn">
            Back to Inspector →
          </Link>
        </div>
      </article>

      <SiteFooter />
    </main>
  );
}
