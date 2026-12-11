'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import './dashboard.css';
import { copyTextSafe, formatTime, shorten } from '../../lib/format';
import { connectWallet, discoverWallets, walletAddress, type WalletSelection } from '../../lib/solana/wallet';
import { signWalletMessage } from '../../lib/solana/sign-message';
import { executeUsdcCheckoutTransfer, type PendingUsdcCheckout } from '../../lib/solana/usdc-checkout';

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
  walletMonthUsage?: number;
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

interface StoredPendingCheckout extends PendingUsdcCheckout {
  wallet: string;
}

const PENDING_CHECKOUT_STORAGE_KEY = 'handshake.pending.checkout.v1';

function readPendingCheckoutForWallet(wallet: string): StoredPendingCheckout | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PENDING_CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPendingCheckout>;
    if (
      parsed &&
      parsed.wallet === wallet &&
      typeof parsed.intentId === 'string' &&
      typeof parsed.signature === 'string' &&
      (parsed.tier === 'pro' || parsed.tier === 'institutional') &&
      typeof parsed.priceUsdc === 'number'
    ) {
      return parsed as StoredPendingCheckout;
    }
    return null;
  } catch {
    return null;
  }
}

function writePendingCheckout(pending: StoredPendingCheckout | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!pending) window.localStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
    else window.localStorage.setItem(PENDING_CHECKOUT_STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

const TIER_LABELS: Record<TierId, string> = {
  explorer: 'Explorer · Free',
  pro_trial: 'Pro 14-Day Trial',
  pro: 'Pro · 10 USDC/mo',
  institutional: 'Institutional · 50 USDC/mo'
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
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [keyLabel, setKeyLabel] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revealedKeyId, setRevealedKeyId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [intent, setIntent] = useState<BillingIntentState | null>(null);
  const [checkoutStage, setCheckoutStage] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<StoredPendingCheckout | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [testMint, setTestMint] = useState('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
  const [testKey, setTestKey] = useState('');
  const [testResult, setTestResult] = useState<{ status: number; headers: Record<string, string>; body: string } | null>(null);
  const [testBusy, setTestBusy] = useState(false);

  const accountGenRef = useRef(0);

  const resetSensitiveState = useCallback(() => {
    setRevealedKey(null);
    setRevealedKeyId(null);
    setCopiedKey(false);
    setTestKey('');
    setTestResult(null);
    setIntent(null);
    setCheckoutStage(null);
    setPendingCheckout(null);
    setWallet(null);
    setOverviewError(null);
    setActionError(null);
    setActionNotice(null);
  }, []);

  const loadKeys = useCallback(async () => {
    const gen = accountGenRef.current;
    setOverviewError(null);
    try {
      const res = await fetch('/api/keys', { cache: 'no-store' });
      if (gen !== accountGenRef.current) return;
      if (res.status === 401) {
        setSessionWallet(null);
        setOverview(null);
        resetSensitiveState();
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setOverviewError(body?.error?.message ?? `Unable to load developer console (${res.status}).`);
        return;
      }
      const data = (await res.json()) as OverviewPayload;
      if (gen !== accountGenRef.current) return;
      setOverview(data);
    } catch {
      if (gen === accountGenRef.current) {
        setOverviewError('Network error while loading API keys and telemetry.');
      }
    }
  }, [resetSensitiveState]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (sessionWallet) {
      setPendingCheckout(readPendingCheckoutForWallet(sessionWallet));
    } else {
      setPendingCheckout(null);
    }
  }, [sessionWallet]);

  useEffect(() => {
    let active = true;
    const gen = accountGenRef.current;
    (async () => {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        if (!active || gen !== accountGenRef.current) return;
        if (!res.ok) {
          setAuthError('Unable to check wallet session right now. Try refreshing.');
          return;
        }
        const data = (await res.json()) as { authenticated?: boolean; wallet?: string | null };
        if (active && gen === accountGenRef.current && data.authenticated && data.wallet) {
          setSessionWallet(data.wallet);
          await loadKeys();
        }
      } catch {
        if (active && gen === accountGenRef.current) {
          setAuthError('Unable to reach authentication service. Check your connection and retry.');
        }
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
    accountGenRef.current += 1;
    const gen = accountGenRef.current;
    try {
      const sel = await connectWallet(preferred);
      if (!sel || gen !== accountGenRef.current) {
        if (!sel) setAuthError('No compatible Solana wallet found. Install Solflare or Phantom.');
        return;
      }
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
      if (gen !== accountGenRef.current) return;

      resetSensitiveState();
      setWallet(sel);
      setSessionWallet(ver.wallet);
      await loadKeys();
    } catch (err) {
      if (gen === accountGenRef.current) {
        setAuthError(err instanceof Error ? err.message : 'Wallet sign-in failed.');
      }
    } finally {
      if (gen === accountGenRef.current) setAuthBusy(false);
    }
  }

  async function signOut() {
    accountGenRef.current += 1;
    setSessionWallet(null);
    setOverview(null);
    resetSensitiveState();
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined);
  }

  async function issueKey(tier: 'explorer' | 'pro_trial') {
    const gen = accountGenRef.current;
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
      const data = (await res.json()) as { rawKey?: string; key?: { id?: string }; error?: { message?: string } };
      if (gen !== accountGenRef.current) return;
      if (!res.ok || !data.rawKey) {
        throw new Error(data.error?.message ?? 'Unable to create API key.');
      }
      setRevealedKey(data.rawKey);
      setRevealedKeyId(data.key?.id ?? null);
      setTestKey(data.rawKey);
      setCopiedKey(false);
      setKeyLabel('');
      setActionNotice('API key created. Copy it now — the raw secret is only shown once.');
      await loadKeys();
    } catch (err) {
      if (gen === accountGenRef.current) {
        setActionError(err instanceof Error ? err.message : 'Failed to create API key.');
      }
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  async function rotateKey(id: string) {
    const gen = accountGenRef.current;
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/keys/rotate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = (await res.json()) as { rawKey?: string; key?: { id?: string }; error?: { message?: string } };
      if (gen !== accountGenRef.current) return;
      if (!res.ok || !data.rawKey) throw new Error(data.error?.message ?? 'Rotate failed.');
      setRevealedKey(data.rawKey);
      setRevealedKeyId(data.key?.id ?? null);
      setTestKey(data.rawKey);
      setCopiedKey(false);
      setActionNotice('Key rotated. Copy the new secret immediately.');
      await loadKeys();
    } catch (err) {
      if (gen === accountGenRef.current) {
        setActionError(err instanceof Error ? err.message : 'Rotate failed.');
      }
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  async function revokeKey(id: string) {
    const gen = accountGenRef.current;
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: { message?: string } };
      if (gen !== accountGenRef.current) return;
      if (!res.ok) throw new Error(data.error?.message ?? 'Revoke failed.');
      if (revealedKeyId === id) {
        if (revealedKey && testKey === revealedKey) setTestKey('');
        setRevealedKey(null);
        setRevealedKeyId(null);
        setCopiedKey(false);
      }
      setActionNotice('Key revoked.');
      await loadKeys();
    } catch (err) {
      if (gen === accountGenRef.current) {
        setActionError(err instanceof Error ? err.message : 'Revoke failed.');
      }
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  async function startCheckout(tier: 'pro' | 'institutional') {
    const gen = accountGenRef.current;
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
      if (gen !== accountGenRef.current) return;
      if (!res.ok || !data.id) throw new Error(data.error?.message ?? 'Could not create checkout intent.');
      setIntent(data);
    } catch (err) {
      if (gen === accountGenRef.current) {
        setActionError(err instanceof Error ? err.message : 'Checkout init failed.');
      }
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  async function confirmCheckoutSignature(intentId: string, txSignature: string, gen = accountGenRef.current) {
    if (gen !== accountGenRef.current) return;
    setCheckoutStage('Verifying payment on server…');
    const res = await fetch('/api/billing/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ intentId, txSignature })
    });
    const data = (await res.json()) as { entitlementTier?: TierId; error?: { code?: string; message?: string } };
    if (gen !== accountGenRef.current) return;
    if (!res.ok || !data.entitlementTier) {
      const code = data.error?.code;
      if (code === 'intent_cancelled' || code === 'tx_failed' || code === 'unknown_intent' || code === 'already_confirmed') {
        writePendingCheckout(null);
        setPendingCheckout(null);
      }
      throw new Error(data.error?.message ?? 'Server verification failed.');
    }

    writePendingCheckout(null);
    setPendingCheckout(null);
    setIntent(null);
    setCheckoutStage(null);
    setActionNotice(`Upgraded to ${TIER_LABELS[data.entitlementTier]} for 30 days.`);
    await loadKeys();
  }

  async function confirmPendingCheckout() {
    if (!pendingCheckout) return;
    const gen = accountGenRef.current;
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await confirmCheckoutSignature(pendingCheckout.intentId, pendingCheckout.signature, gen);
    } catch (err) {
      if (gen === accountGenRef.current) {
        setCheckoutStage(null);
        setActionError(err instanceof Error ? err.message : 'Pending payment confirmation failed.');
      }
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  function dismissPendingCheckout() {
    writePendingCheckout(null);
    setPendingCheckout(null);
    setActionNotice('Cleared pending checkout reminder.');
  }

  async function resolveMatchingWallet(preferredWallet?: 'Solflare' | 'Phantom'): Promise<WalletSelection> {
    if (!preferredWallet && wallet && (!sessionWallet || (walletAddress(wallet) ?? wallet.account.address) === sessionWallet)) {
      return wallet;
    }
    if (!preferredWallet && sessionWallet) {
      const discovered = await discoverWallets();
      for (const candidate of discovered) {
        const matched = candidate.accounts?.find((acc) => acc.address === sessionWallet);
        if (matched) {
          const sel = { wallet: candidate, account: matched };
          setWallet(sel);
          return sel;
        }
      }
    }
    const connected = await connectWallet(preferredWallet);
    if (!connected) {
      throw new Error('Connect Solflare or Phantom to pay with Mainnet USDC.');
    }
    const addr = walletAddress(connected) ?? connected.account.address;
    if (sessionWallet && addr !== sessionWallet) {
      setWallet(null);
      throw new Error(
        `Connected wallet (${shorten(addr)}) does not match signed-in wallet (${shorten(sessionWallet)}). Switch account or pick Solflare/Phantom below.`
      );
    }
    setWallet(connected);
    return connected;
  }

  async function payIntentWithWallet(preferredWallet?: 'Solflare' | 'Phantom') {
    if (!intent) return;
    if (Date.now() >= Date.parse(intent.expiresAt)) {
      setActionError('This checkout session expired. Create a fresh checkout before sending USDC.');
      return;
    }
    if (pendingCheckout && pendingCheckout.intentId === intent.id) {
      await confirmPendingCheckout();
      return;
    }
    const gen = accountGenRef.current;
    const activeWalletAddress = sessionWallet;
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const activeWallet = await resolveMatchingWallet(preferredWallet);
      if (gen !== accountGenRef.current) return;
      const txSignature = await executeUsdcCheckoutTransfer({
        selection: activeWallet,
        usdcMint: intent.usdcMint,
        treasury: intent.treasury,
        amountAtomic: intent.amountAtomic,
        memo: intent.memo,
        intentId: intent.id,
        tier: intent.tier,
        priceUsdc: intent.priceUsdc,
        expiresAtMs: Date.parse(intent.expiresAt),
        onSignedPending: (signed) => {
          if (!activeWalletAddress) return;
          const record: StoredPendingCheckout = { ...signed, wallet: activeWalletAddress };
          writePendingCheckout(record);
          if (gen === accountGenRef.current) {
            setPendingCheckout(record);
          }
        },
        onStage: (stage) => {
          if (gen === accountGenRef.current) setCheckoutStage(stage);
        }
      });

      await confirmCheckoutSignature(intent.id, txSignature, gen);
    } catch (err) {
      if (gen === accountGenRef.current) {
        setCheckoutStage(null);
        setActionError(err instanceof Error ? err.message : 'USDC payment failed.');
      }
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  async function cancelCheckout() {
    if (!intent) return;
    const gen = accountGenRef.current;
    setActionBusy(true);
    try {
      await fetch('/api/billing/cancel', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ intentId: intent.id })
      });
      if (gen === accountGenRef.current) setIntent(null);
    } finally {
      if (gen === accountGenRef.current) setActionBusy(false);
    }
  }

  async function runApiTest() {
    const trimmed = testMint.trim();
    if (!trimmed) return;
    const gen = accountGenRef.current;
    setTestBusy(true);
    try {
      const headers: Record<string, string> = { accept: 'application/json' };
      if (testKey.trim()) headers.authorization = `Bearer ${testKey.trim()}`;
      const res = await fetch(`/api/signal/${encodeURIComponent(trimmed)}`, { headers });
      const bodyText = await res.text();
      if (gen !== accountGenRef.current) return;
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
      if (gen === accountGenRef.current) setTestBusy(false);
    }
  }

  const totalMonthUsage = overview?.walletMonthUsage ?? overview?.keys.reduce((sum, item) => sum + item.monthUsage, 0) ?? 0;
  const intentExpired = intent !== null && nowMs >= Date.parse(intent.expiresAt);
  const isInstitutional = overview?.entitlement.tier === 'institutional';
  const hasMatchingPendingIntent = Boolean(pendingCheckout && intent && pendingCheckout.intentId === intent.id);

  return (
    <main className="shell dash-shell">
      <header className="dash-header">
        <div className="dash-brand-row">
          <Link className="dash-logo" href="/">
            <span className="dash-logo-flame" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="2" width="20" height="20" rx="6" fill="rgba(255,150,64,0.14)" stroke="rgba(255,150,64,0.65)" strokeWidth="1.4" />
                <path d="M8.5 14.5L12 11L15.5 14.5M8.5 9.5H15.5" stroke="#ff9640" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>
              handshake<span className="dash-logo-dot">.</span>
            </span>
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
        <h1>
          API keys &amp; <span className="dash-hero-accent">usage console.</span>
        </h1>
        <p className="dash-subtitle">
          Issue free Explorer keys, activate a 14-day Pro trial, inspect monthly request telemetry, or upgrade tiers
          directly on-chain with Solana Mainnet USDC.
        </p>
      </section>

      {loadingSession && <p className="dash-loading">Checking wallet session…</p>}

      {!loadingSession && !sessionWallet && (
        <div className="dash-auth-portal">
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

          <aside className="dash-panel dash-spec-card" aria-label="Console capabilities">
            <p className="card-kicker">API TIERS &amp; SETTLEMENT</p>
            <h2>What unlocks after Ed25519 sign-in</h2>
            <div className="dash-spec-list">
              <div className="dash-spec-row">
                <div>
                  <strong>Explorer Sandbox</strong>
                  <small>30 RPM · 10,000 lookups/mo · Free forever</small>
                </div>
                <span className="dash-pill dash-pill-accent">0 USDC</span>
              </div>
              <div className="dash-spec-row">
                <div>
                  <strong>Pro 14-Day Free Trial</strong>
                  <small>300 RPM · 100,000 lookups/mo · 1× per wallet</small>
                </div>
                <span className="dash-pill dash-pill-accent">14d Free</span>
              </div>
              <div className="dash-spec-row">
                <div>
                  <strong>Pro &amp; Institutional Passes</strong>
                  <small>Up to 1,500 RPM · 2M lookups/mo via Mainnet USDC</small>
                </div>
                <span className="dash-pill">10 / 50 USDC</span>
              </div>
            </div>
            <div className="dash-spec-foot">
              <span>Mainnet USDC · Memo-Bound Settlement</span>
              <span>GET /api/signal/:mint</span>
            </div>
          </aside>
        </div>
      )}

      {!loadingSession && sessionWallet && !overview && (
        <section className="dash-auth-card" aria-label="Workspace load error">
          <h2>Unable to load developer telemetry</h2>
          <p>{overviewError ?? 'The developer console could not load your API keys.'}</p>
          <div className="dash-auth-actions">
            <button type="button" className="dash-btn-primary" onClick={() => void loadKeys()}>
              Retry loading workspace →
            </button>
            <button type="button" className="dash-btn-secondary" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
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
              <strong>
                {totalMonthUsage.toLocaleString('en-US')} {totalMonthUsage === 1 ? 'request' : 'requests'}
              </strong>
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

          {pendingCheckout && (
            <section className="dash-checkout-card dash-pending-card" aria-label="Pending USDC confirmation">
              <div>
                <p className="card-kicker">PENDING MAINNET USDC VERIFICATION</p>
                <h3>
                  {TIER_LABELS[pendingCheckout.tier]} · {pendingCheckout.priceUsdc} USDC
                </h3>
                <p className="dash-checkout-meta">
                  Signed tx: <code>{shorten(pendingCheckout.signature)}</code> · Verify on-chain without sending duplicate USDC.
                </p>
              </div>
              <div className="dash-checkout-actions">
                <button type="button" className="dash-btn-primary" disabled={actionBusy} onClick={() => void confirmPendingCheckout()}>
                  {actionBusy ? 'Verifying…' : 'Verify Pending Payment →'}
                </button>
                <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={dismissPendingCheckout}>
                  Dismiss
                </button>
              </div>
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
                {intentExpired && (
                  <p className="dash-checkout-expired">
                    Checkout window expired. Create a fresh checkout before approving any USDC transfer.
                  </p>
                )}
                {checkoutStage && <p className="dash-checkout-stage">{checkoutStage}</p>}
              </div>
              <div className="dash-checkout-actions">
                {intentExpired ? (
                  <button
                    type="button"
                    className="dash-btn-primary"
                    disabled={actionBusy}
                    onClick={() => void startCheckout(intent.tier)}
                  >
                    Create Fresh Checkout →
                  </button>
                ) : hasMatchingPendingIntent ? (
                  <button type="button" className="dash-btn-primary" disabled={actionBusy} onClick={() => void confirmPendingCheckout()}>
                    {actionBusy ? 'Verifying…' : 'Verify Signed Payment →'}
                  </button>
                ) : (
                  <>
                    <button type="button" className="dash-btn-primary" disabled={actionBusy} onClick={() => void payIntentWithWallet()}>
                      {actionBusy ? 'Processing…' : `Pay ${intent.priceUsdc} USDC →`}
                    </button>
                    <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={() => void payIntentWithWallet('Solflare')}>
                      Solflare
                    </button>
                    <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={() => void payIntentWithWallet('Phantom')}>
                      Phantom
                    </button>
                  </>
                )}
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
              {!isInstitutional && (
                <button type="button" className="dash-btn-secondary" disabled={actionBusy} onClick={() => void startCheckout('pro')}>
                  Upgrade Pro · 10 USDC
                </button>
              )}
              <button
                type="button"
                className="dash-btn-secondary"
                disabled={actionBusy}
                onClick={() => void startCheckout('institutional')}
              >
                {isInstitutional ? 'Renew Institutional · 50 USDC' : 'Upgrade Institutional · 50 USDC'}
              </button>
              {isInstitutional && (
                <span className="dash-upgrade-note">Institutional active · Pro downgrade disabled to preserve remaining term.</span>
              )}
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
              <div className="dash-table-wrap" tabIndex={0} role="region" aria-label="Your API Keys">
                <table className="dash-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th role="columnheader" scope="col">Label &amp; Prefix</th>
                      <th role="columnheader" scope="col">Tier</th>
                      <th role="columnheader" scope="col">RPM</th>
                      <th role="columnheader" scope="col">Monthly Usage</th>
                      <th role="columnheader" scope="col">Status</th>
                      <th role="columnheader" scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {overview.keys.map((item) => {
                      const isExpired = item.revokedAt === null && item.expiresAt !== null && Date.parse(item.expiresAt) <= nowMs;
                      const statusLabel = item.revokedAt
                        ? `Revoked (${formatTime(item.revokedAt)})`
                        : isExpired && item.expiresAt
                          ? `Expired (${formatTime(item.expiresAt)})`
                          : 'Active';
                      const statusClass = item.revokedAt || isExpired ? 'revoked' : 'active';
                      return (
                        <tr key={item.id} role="row">
                          <td role="cell">
                            <strong>{item.label}</strong>
                            <small>{item.keyPrefix}…</small>
                          </td>
                          <td role="cell" data-label="Tier">{TIER_LABELS[item.tier]}</td>
                          <td role="cell" data-label="RPM">{item.rpmLimit} RPM</td>
                          <td role="cell" data-label="Usage">
                            {item.monthUsage.toLocaleString('en-US')} / {item.monthlyQuota.toLocaleString('en-US')}
                          </td>
                          <td role="cell" data-label="Status">
                            <span className={`dash-status ${statusClass}`}>{statusLabel}</span>
                          </td>
                          <td role="cell" className="dash-key-actions" data-label={!item.revokedAt ? 'Actions' : undefined}>
                            {!item.revokedAt && (
                              <>
                                {!isExpired && (
                                  <button type="button" disabled={actionBusy} onClick={() => void rotateKey(item.id)}>
                                    Rotate
                                  </button>
                                )}
                                <button type="button" disabled={actionBusy} onClick={() => void revokeKey(item.id)}>
                                  Revoke
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
