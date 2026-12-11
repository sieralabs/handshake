'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import './dashboard.css';
import { copyTextSafe, formatTime, shorten } from '../../lib/format';
import { connectWallet, walletAddress, type WalletSelection } from '../../lib/solana/wallet';
import { signWalletMessage } from '../../lib/solana/sign-message';
import { executeUsdcCheckoutTransfer } from '../../lib/solana/usdc-checkout';

type TierId = 'explorer' | 'pro_trial' | 'pro' | 'institutional';

interface KeySummary {
  id: string;
  keyPrefix: string;
  label: string;
  tier: TierId;
  rpmLimit: number;
  monthlyQuota: number;
  monthUsage: number;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

interface OverviewPayload {
  entitlement: { tier: TierId; expiresAt: string | null; trialUsed: boolean };
  monthKey: string;
  keys: KeySummary[];
}

interface BillingIntentState {
  id: string;
  tier: 'pro' | 'institutional';
  priceUsdc: number;
  amountAtomic: number;
  usdcMint: string;
  treasury: string;
  memo: string;
  expiresAt: string;
}

const TIER_LABELS: Record<TierId, string> = {
  explorer: 'Explorer · Free',
  pro_trial: 'Pro 14-Day Trial',
  pro: 'Pro · $49/mo',
  institutional: 'Institutional · $499/mo'
};

export function DashboardClient() {
  const searchParams = useSearchParams();
  const requestedTier = searchParams.get('tier');

  const [sessionWallet, setSessionWallet] = useState<string | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [wallet, setWallet] = useState<WalletSelection | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [keyLabel, setKeyLabel] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [intent, setIntent] = useState<BillingIntentState | null>(null);
  const [checkoutStage, setCheckoutStage] = useState<string | null>(null);

  const [testMint, setTestMint] = useState('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
  const [testKey, setTestKey] = useState('');
  const [testResult, setTestResult] = useState<{ status: number; headers: Record<string, string>; body: string } | null>(null);
  const [testBusy, setTestBusy] = useState(false);

  const loadKeys = useCallback(async () => {
    const res = await fetch('/api/keys', { cache: 'no-store' });
    if (res.status === 401) {
      setSessionWallet(null);
      setOverview(null);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as OverviewPayload;
      setOverview(data);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        const data = (await res.json()) as { authenticated?: boolean; wallet?: string | null };
        if (active && data.authenticated && data.wallet) {
          setSessionWallet(data.wallet);
          await loadKeys();
        }
      } catch {
        // Ignore boot check errors.
      } finally {
        if (active) setLoadingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadKeys]);

  async function signInWithWallet(preferred?: 'Solflare' | 'Phantom') {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const sel = await connectWallet(preferred);
      if (!sel) {
        setAuthError('No compatible Solana wallet found. Install Solflare or Phantom.');
        return;
      }
      setWallet(sel);
      const addr = walletAddress(sel) ?? sel.account.address;
      const chRes = await fetch('/api/auth/challenge', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ wallet: addr })
      });
      const ch = (await chRes.json()) as { nonce?: string; message?: string; error?: { message?: string } };
      if (!chRes.ok || !ch.nonce || !ch.message) {
        throw new Error(ch.error?.message ?? 'Failed to start Sign-In With Solana challenge.');
      }

      const signature = await signWalletMessage(sel, ch.message);
      const verRes = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ wallet: addr, nonce: ch.nonce, signature })
      });
      const ver = (await verRes.json()) as { wallet?: string; error?: { message?: string } };
      if (!verRes.ok || !ver.wallet) {
        throw new Error(ver.error?.message ?? 'Signature verification failed.');
      }

      setSessionWallet(ver.wallet);
      await loadKeys();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Wallet sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    await fetch('/api/auth/session', { method: 'DELETE' });
    setSessionWallet(null);
    setOverview(null);
    setRevealedKey(null);
    setIntent(null);
  }

  async function issueKey(tier: 'explorer' | 'pro_trial') {
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          label: keyLabel.trim() || (tier === 'pro_trial' ? 'Pro Trial Key' : 'Explorer Key'),
          tier
        })
      });
      const data = (await res.json()) as { rawKey?: string; error?: { message?: string } };
      if (!res.ok || !data.rawKey) {
        throw new Error(data.error?.message ?? 'Unable to create API key.');
      }
      setRevealedKey(data.rawKey);
      setTestKey(data.rawKey);
      setCopiedKey(false);
      setKeyLabel('');
      setActionNotice('API key created. Copy it now — the raw secret is only shown once.');
      await loadKeys();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create API key.');
    } finally {
      setActionBusy(false);
    }
  }

  async function rotateKey(id: string) {
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/keys/rotate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = (await res.json()) as { rawKey?: string; error?: { message?: string } };
      if (!res.ok || !data.rawKey) throw new Error(data.error?.message ?? 'Rotate failed.');
      setRevealedKey(data.rawKey);
      setTestKey(data.rawKey);
      setCopiedKey(false);
      setActionNotice('Key rotated. Copy the new secret immediately.');
      await loadKeys();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Rotate failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function revokeKey(id: string) {
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) throw new Error(data.error?.message ?? 'Revoke failed.');
      setActionNotice('Key revoked.');
      await loadKeys();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Revoke failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function startCheckout(tier: 'pro' | 'institutional') {
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/billing/intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tier })
      });
      const data = (await res.json()) as BillingIntentState & { error?: { message?: string } };
      if (!res.ok || !data.id) throw new Error(data.error?.message ?? 'Could not create checkout intent.');
      setIntent(data);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Checkout init failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function payIntentWithWallet() {
    if (!intent) return;
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const activeWallet = wallet ?? (await connectWallet());
      if (!activeWallet) throw new Error('Connect Phantom or Solflare to pay with Mainnet USDC.');
      setWallet(activeWallet);
      const addr = walletAddress(activeWallet) ?? activeWallet.account.address;
      if (sessionWallet && addr !== sessionWallet) {
        throw new Error(`Connected wallet (${shorten(addr)}) does not match signed-in wallet (${shorten(sessionWallet)}).`);
      }

      const txSignature = await executeUsdcCheckoutTransfer({
        selection: activeWallet,
        usdcMint: intent.usdcMint,
        treasury: intent.treasury,
        amountAtomic: intent.amountAtomic,
        memo: intent.memo,
        onStage: setCheckoutStage
      });

      setCheckoutStage('Verifying payment on server…');
      const res = await fetch('/api/billing/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ intentId: intent.id, txSignature })
      });
      const data = (await res.json()) as { entitlementTier?: TierId; error?: { message?: string } };
      if (!res.ok || !data.entitlementTier) {
        throw new Error(data.error?.message ?? 'Server verification failed.');
      }

      setIntent(null);
      setCheckoutStage(null);
      setActionNotice(`Upgraded to ${TIER_LABELS[data.entitlementTier]} for 30 days.`);
      await loadKeys();
    } catch (err) {
      setCheckoutStage(null);
      setActionError(err instanceof Error ? err.message : 'USDC payment failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function cancelCheckout() {
    if (!intent) return;
    setActionBusy(true);
    try {
      await fetch('/api/billing/cancel', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ intentId: intent.id })
      });
      setIntent(null);
    } finally {
      setActionBusy(false);
    }
  }

  async function runApiTest() {
    const trimmed = testMint.trim();
    if (!trimmed) return;
    setTestBusy(true);
    try {
      const headers: Record<string, string> = { accept: 'application/json' };
      if (testKey.trim()) headers.authorization = `Bearer ${testKey.trim()}`;
      const res = await fetch(`/api/signal/${encodeURIComponent(trimmed)}`, { headers });
      const bodyText = await res.text();
      let pretty = bodyText;
      try {
        pretty = JSON.stringify(JSON.parse(bodyText), null, 2);
      } catch {
        // Keep raw body.
      }
      setTestResult({
        status: res.status,
        headers: {
          tier: res.headers.get('x-handshake-tier') ?? 'public-ip',
          limit: res.headers.get('x-ratelimit-limit') ?? '30',
          remaining: res.headers.get('x-quota-remaining') ?? '—'
        },
        body: pretty.slice(0, 2600)
      });
    } finally {
      setTestBusy(false);
    }
  }

  const totalMonthUsage = overview?.keys.reduce((sum, item) => sum + item.monthUsage, 0) ?? 0;

  return (
    <main className="shell dash-shell">
      <header className="dash-header">
        <div className="dash-brand-row">
          <Link className="dash-logo" href="/">
            <span className="dash-logo-mark">h</span>
            <span>handshake</span>
          </Link>
          <span className="dash-env-badge">Developer Console</span>
        </div>
        <nav className="dash-nav" aria-label="Console navigation">
          <Link href="/">← Inspector</Link>
          <Link href="/#pricing">Pricing</Link>
          {sessionWallet && (
            <button type="button" className="dash-signout" onClick={() => void signOut()}>
              Sign out <span className="dash-signout-addr">({shorten(sessionWallet)})</span>
            </button>
          )}
        </nav>
      </header>

      <section className="dash-hero">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          Sign-In With Solana (Ed25519) · Mainnet USDC Billing
        </p>
        <h1>API Keys &amp; Usage Console.</h1>
        <p className="dash-subtitle">
          Issue free Explorer keys, activate a 14-day Pro trial, inspect monthly request telemetry, or upgrade tiers
          directly on-chain with Solana Mainnet USDC.
        </p>
      </section>

      {loadingSession && <p className="dash-loading">Checking wallet session…</p>}

      {!loadingSession && !sessionWallet && (
        <section className="dash-auth-card" aria-label="Wallet authentication">
          <div className="dash-auth-head">
            <span className="dash-pill">Zero Passwords · Off-Chain Ed25519</span>
            {requestedTier && <span className="dash-pill dash-pill-accent">Selected: {requestedTier}</span>}
          </div>
          <h2>Connect your Solana wallet to continue</h2>
          <p>
            Authentication signs a domain-bound challenge message off-chain. No transaction is created and zero gas fees
            are spent to open your developer console.
          </p>
          <div className="dash-auth-actions">
            <button type="button" className="dash-btn-primary" disabled={authBusy} onClick={() => void signInWithWallet('Solflare')}>
              {authBusy ? 'Waiting for signature…' : 'Sign in with Solflare →'}
            </button>
            <button type="button" className="dash-btn-secondary" disabled={authBusy} onClick={() => void signInWithWallet()}>
              Connect Phantom / Wallet Standard
            </button>
          </div>
          {authError && (
            <p className="dash-alert" role="alert">
              {authError}
            </p>
          )}
        </section>
      )}

      {!loadingSession && sessionWallet && overview && (
        <div className="dash-grid">
          <section className="dash-summary-bar" aria-label="Account summary">
            <div className="dash-stat">
              <span>Authenticated Wallet</span>
              <strong>{shorten(sessionWallet)}</strong>
            </div>
            <div className="dash-stat">
              <span>Current Plan</span>
              <strong>{TIER_LABELS[overview.entitlement.tier]}</strong>
            </div>
            <div className="dash-stat">
              <span>Monthly Usage ({overview.monthKey})</span>
              <strong>{totalMonthUsage.toLocaleString('en-US')} requests</strong>
            </div>
            <div className="dash-stat">
              <span>Plan Renewal / Expiry</span>
              <strong>{overview.entitlement.expiresAt ? overview.entitlement.expiresAt.slice(0, 10) : 'Never expires'}</strong>
            </div>
          </section>

          {actionError && (
            <p className="dash-alert" role="alert">
              {actionError}
            </p>
          )}
          {actionNotice && (
            <p className="dash-notice" role="status">
              {actionNotice}
            </p>
          )}

          {revealedKey && (
            <section className="dash-secret-banner" role="status" aria-label="New API key secret">
              <div>
                <strong>Save your raw API key now</strong>
                <p>For security, Handshake only hashes and stores the prefix after this view closes.</p>
                <code>{revealedKey}</code>
              </div>
              <button
                type="button"
                className="dash-btn-primary"
                onClick={async () => {
                  if (await copyTextSafe(revealedKey)) setCopiedKey(true);
                }}
              >
                {copiedKey ? 'Copied ✓' : 'Copy key'}
              </button>
            </section>
          )}

          {intent && (
            <section className="dash-checkout-card" aria-label="USDC checkout">
              <div>
                <p className="card-kicker">SOLANA MAINNET USDC CHECKOUT</p>
                <h3>
                  {TIER_LABELS[intent.tier]} · {intent.priceUsdc} USDC
                </h3>
                <p className="dash-checkout-meta">
                  Treasury: <code>{shorten(intent.treasury)}</code> · Memo: <code>{intent.memo}</code>
                </p>
                {checkoutStage && <p className="dash-checkout-stage">{checkoutStage}</p>}
              </div>
              <div className="dash-checkout-actions">
                <button type="button" className="dash-btn-primary" disabled={actionBusy} onClick={() => void payIntentWithWallet()}>
                  {actionBusy ? 'Processing…' : `Pay ${intent.priceUsdc} USDC →`}
                </button>
                <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={() => void cancelCheckout()}>
                  Cancel
                </button>
              </div>
            </section>
          )}

          <section className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <p className="card-kicker">PROVISIONING</p>
                <h2>Create API key or upgrade tier</h2>
              </div>
            </div>
            <div className="dash-provision-row">
              <input
                value={keyLabel}
                onChange={(e) => setKeyLabel(e.target.value)}
                placeholder="Key label (e.g. Swap Guard Bot)"
                aria-label="API key label"
              />
              <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={() => void issueKey('explorer')}>
                Issue Explorer Key ($0)
              </button>
              <button
                type="button"
                className="dash-btn-primary"
                disabled={actionBusy || overview.entitlement.trialUsed}
                onClick={() => void issueKey('pro_trial')}
              >
                {overview.entitlement.trialUsed ? 'Pro Trial Claimed' : 'Start 14-Day Pro Trial'}
              </button>
            </div>
            <div className="dash-upgrade-row">
              <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={() => void startCheckout('pro')}>
                Upgrade Pro · 49 USDC
              </button>
              <button
                type="button"
                className="dash-btn-secondary"
                disabled={actionBusy}
                onClick={() => void startCheckout('institutional')}
              >
                Upgrade Institutional · 499 USDC
              </button>
            </div>
          </section>

          <section className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <p className="card-kicker">CREDENTIALS &amp; TELEMETRY</p>
                <h2>Your API Keys ({overview.keys.length})</h2>
              </div>
            </div>
            {overview.keys.length === 0 ? (
              <p className="dash-empty">No API keys yet. Issue an Explorer key or start your 14-day Pro trial above.</p>
            ) : (
              <div className="dash-table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Label &amp; Prefix</th>
                      <th>Tier</th>
                      <th>RPM</th>
                      <th>Monthly Usage</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.keys.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.label}</strong>
                          <small>{item.keyPrefix}…</small>
                        </td>
                        <td>{TIER_LABELS[item.tier]}</td>
                        <td>{item.rpmLimit} RPM</td>
                        <td>
                          {item.monthUsage.toLocaleString('en-US')} / {item.monthlyQuota.toLocaleString('en-US')}
                        </td>
                        <td>
                          <span className={`dash-status ${item.revokedAt ? 'revoked' : 'active'}`}>
                            {item.revokedAt ? `Revoked (${formatTime(item.revokedAt)})` : 'Active'}
                          </span>
                        </td>
                        <td className="dash-key-actions">
                          {!item.revokedAt && (
                            <>
                              <button type="button" disabled={actionBusy} onClick={() => void rotateKey(item.id)}>
                                Rotate
                              </button>
                              <button type="button" disabled={actionBusy} onClick={() => void revokeKey(item.id)}>
                                Revoke
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <p className="card-kicker">LIVE TESTER</p>
                <h2>Verify Signal API Endpoint</h2>
              </div>
            </div>
            <div className="dash-tester-inputs">
              <input
                value={testMint}
                onChange={(e) => setTestMint(e.target.value)}
                placeholder="Solana mint address"
                aria-label="Test mint address"
              />
              <input
                value={testKey}
                onChange={(e) => setTestKey(e.target.value)}
                placeholder="Optional hs_live_... API key"
                aria-label="Test API key"
              />
              <button type="button" className="dash-btn-primary" disabled={testBusy} onClick={() => void runApiTest()}>
                {testBusy ? 'Calling…' : 'Send GET /api/signal'}
              </button>
            </div>
            {testResult && (
              <div className="dash-tester-output">
                <div className="dash-tester-meta">
                  <span>HTTP {testResult.status}</span>
                  <span>Tier: {testResult.headers.tier}</span>
                  <span>Limit: {testResult.headers.limit} RPM</span>
                  <span>Quota Remaining: {testResult.headers.remaining}</span>
                </div>
                <pre>{testResult.body}</pre>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
