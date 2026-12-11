import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '../../components/navbar/Navbar';
import { SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';
import '../../components/docs/legal.css';

export const metadata: Metadata = {
  title: 'Privacy Notice — handshake',
  description: 'How Handshake handles wallet addresses, API keys, SQLite billing telemetry, CoinGecko/Solana RPC lookups, and browser storage.'
};

export default function PrivacyPage() {
  return (
    <main className="shell" id="top">
      <Navbar />

      <article className="legal-shell">
        <h1>privacy.</h1>
        <p className="legal-updated">
          interim privacy notice, updated 11 december 2026. this explains exactly what handshake stores and sends based
          on our production code today.
        </p>

        <h2>who we are</h2>
        <p>
          handshake is operated by <strong>Siera Labs</strong>. for privacy requests or questions, write to{' '}
          <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a>.
        </p>

        <h2>public by nature</h2>
        <p>
          Solana wallet addresses, SPL token balances, mint authorities, and confirmed Mainnet USDC checkout transactions
          are permanently public on the Solana ledger. anyone can inspect on-chain transfers you broadcast.
        </p>

        <h2>what we store on the server</h2>
        <p>
          when you sign in to <Link href="/dashboard">/dashboard</Link> or provision API access, our server-side SQLite
          database (<code>HANDSHAKE_DB_PATH</code>) stores only the minimum records required for operation:
        </p>
        <ul>
          <li>
            <strong>Wallet sessions (Ed25519 SIWS):</strong> your Solana public address, cryptographic nonces, and
            HttpOnly session expiry timestamps—no email addresses, passwords, or private keys.
          </li>
          <li>
            <strong>API keys &amp; usage metering:</strong> one-way SHA-256 hashes of issued keys, your key label, tier,
            creation/revocation timestamps, and per-wallet monthly lookup counters (<code>wallet_usage_monthly</code>).
          </li>
          <li>
            <strong>Mainnet USDC billing receipts:</strong> checkout intent IDs, memo strings, tier selection, and
            confirmed Solana transaction signatures (retained to prevent replay across upgrades).
          </li>
          <li>
            <strong>Anonymous rate-limit memory:</strong> unauthenticated <code>GET /api/signal/:mint</code> requests
            temporarily track request IP headers in an in-memory 60-second sliding window strictly to enforce rate limits.
          </li>
        </ul>

        <h2>third-party upstream providers</h2>
        <p>
          when you look up a mint, our backend forwards only the requested canonical mint address (never your browser IP
          key headers or wallet secrets) to <strong>CoinGecko API</strong> and <strong>Helius / Solana RPC</strong> to
          fetch live market context, authorities, and holder concentration. client-signed transfers in Safe Send connect
          directly between your browser wallet extension and Solana RPC nodes.
        </p>

        <h2>in your browser</h2>
        <p>
          we do not run third-party advertising trackers or marketing cookies. your browser stores strictly functional
          state in <code>localStorage</code> and <code>HttpOnly</code> session cookies:
        </p>
        <ul>
          <li>
            <code>handshake.recent.mints.v1</code> — recent inspected mint addresses shown as quick-access chips.
          </li>
          <li>
            <code>handshake.pending.send.v1</code> — pending SPL send signature &amp; cluster so interrupted tabs can
            reconcile confirmation safely.
          </li>
          <li>Pending Developer Console USDC checkout intent metadata for confirmation recovery.</li>
        </ul>

        <h2>your choices</h2>
        <p>
          you can sign out of the Developer Console, revoke any active API key immediately in{' '}
          <Link href="/dashboard">/dashboard</Link>, or clear your browser storage at any time. for data deletion
          inquiries on server records, email <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a>.
        </p>

        <div className="legal-back-row">
          <Link href="/terms" className="ghost-pill-btn">
            Read Terms of Use →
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
