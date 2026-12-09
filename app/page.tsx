'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { PublicKey } from '@solana/web3.js';
import { buildSolanaPayTransferRequest } from '../lib/solana/pay';
import { connectWallet, walletAddress, type WalletSelection, type WalletAccountLike } from '../lib/solana/wallet';
import { handshakeService, type TokenVerificationResult, type VerificationStatus } from '../lib/handshake-service';

const PRESETS = [
  { label: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', caution: false },
  { label: 'wSOL', mint: 'So11111111111111111111111111111111111111112', caution: false },
  { label: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', caution: false },
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', caution: false },
  { label: 'Test Unverified', mint: '11111111111111111111111111111111', caution: true }
] as const;

const RECENT_STORAGE_KEY = 'handshake.recent.mints.v1';
const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const FAQS = [
  {
    q: 'What does Handshake verify?',
    a: 'Handshake compares a canonical Solana mint address across CoinGecko token/market data and Helius on-chain asset & authority checks before you sign.'
  },
  {
    q: 'Does Handshake create or sign a transaction?',
    a: 'No. Every lookup is read-only. In Receive mode it can format a standard Solana Pay URI for an inspected mint, while your wallet keeps full control of every signature.'
  },
  {
    q: 'How are CoinGecko and Helius used?',
    a: 'CoinGecko provides live USD price, 24h change, market cap, volume, and 7-day price history. Helius provides on-chain mint/freeze authority status, supply, decimals, and top-10 holder concentration.'
  },
  {
    q: 'What does Unknown mean?',
    a: 'The available evidence was incomplete or a provider could not verify the mint. Unknown is never an approval to proceed.'
  },
  {
    q: 'Can wallets and teams integrate Handshake?',
    a: 'Yes. Wallets, merchants, and token communities can integrate the Signal Card API or reach us at hello@sieralabs.com and GitHub.'
  }
];

interface WalletEventsFeature {
  on(event: 'change', listener: (props: { accounts?: readonly WalletAccountLike[] }) => void): () => void;
}

interface RecentEntry {
  mint: string;
  label: string;
}

function isValidMintFormat(value: string): boolean {
  const trimmed = value.trim();
  if (!BASE58_RE.test(trimmed)) return false;
  try {
    return new PublicKey(trimmed).toBase58() === trimmed;
  } catch {
    return false;
  }
}

function shorten(value: string): string {
  return value.length > 18 ? `${value.slice(0, 6)}…${value.slice(-6)}` : value;
}

function formatTime(value: string | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(date);
}

function formatUsd(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (value === 0) return '$0.00';
  if (value < 0.0001) return `$${value.toExponential(2)}`;
  if (value < 1) return `$${value.toFixed(4)}`;
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatCompact(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value);
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback for non-HTTPS contexts.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function Home() {
  const [mode, setMode] = useState<'send' | 'receive'>('send');
  const [mint, setMint] = useState('');
  const [amount, setAmount] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [status, setStatus] = useState<VerificationStatus>('NotConfigured');
  const [result, setResult] = useState<TokenVerificationResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [wallet, setWallet] = useState<WalletSelection | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [openFaq, setOpenFaq] = useState<string | null>(FAQS[0].q);
  const requestIdRef = useRef(0);
  const mintRef = useRef('');
  const [verifiedMint, setVerifiedMint] = useState<string | null>(null);

  function invalidateInspection() {
    requestIdRef.current += 1;
    setChecking(false);
    setResult(null);
    setVerifiedMint(null);
    setStatus('NotConfigured');
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RecentEntry[];
        if (Array.isArray(parsed)) setRecent(parsed.slice(0, 5));
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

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

  const statusCopy = useMemo(
    () =>
      ({
        NotConfigured: {
          label: 'Awaiting mint',
          text: 'Select a sample token or paste any Solana mint address to inspect identity, liquidity, and on-chain authorities.'
        },
        Genuine: {
          label: 'Genuine signal',
          text: 'Token identity, CoinGecko market context, and Helius on-chain evidence align cleanly.'
        },
        Caution: {
          label: 'Caution · active risk',
          text: 'The mint identity may be valid, but the returned evidence includes active authority or other risk flags.'
        },
        LookalikeRisk: {
          label: 'Lookalike / caution',
          text: 'Evidence is incomplete or mismatched. Inspect every authority and market warning before signing.'
        },
        Unknown: {
          label: 'Unknown',
          text: result?.message || 'This mint could not be verified. No transaction was created.'
        }
      })[status],
    [status, result?.message]
  );

  const hasSignal = status !== 'NotConfigured';
  const freshLabel =
    result?.freshness === 'live'
      ? 'Live · 2/2 sources'
      : result?.freshness === 'partial'
        ? 'Partial · 1/2 sources'
        : result?.freshness === 'unavailable'
          ? 'Unavailable'
          : '—';

  const freshnessStateClass =
    result?.freshness === 'live'
      ? 'state-live'
      : result?.freshness === 'partial'
        ? 'state-partial'
        : hasSignal
          ? 'state-unavailable'
          : '';

  const normalizedAmount = amount.replace(/,/g, '').trim();
  const amountError = normalizedAmount && !/^\d+(?:\.\d+)?$/.test(normalizedAmount)
    ? 'Enter a non-negative decimal amount, or leave it blank.'
    : null;
  const parsedAmount = Number(normalizedAmount);
  const estimatedUsd =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && typeof result?.market?.priceUsd === 'number'
      ? parsedAmount * result.market.priceUsd
      : null;

  const solanaPayUri = useMemo(() => {
    if (mode !== 'receive' || !isValidMintFormat(mint) || verifiedMint !== mint.trim() || amountError) return null;
    const recipient = wallet ? walletAddress(wallet) ?? wallet.account.address : null;
    if (!recipient) return null;
    try {
      return buildSolanaPayTransferRequest({
        recipient,
        splToken: mint.trim(),
        amount: normalizedAmount || undefined,
        label: result?.status === 'Genuine' ? 'Handshake Verified Request' : 'Handshake Transfer Request',
        message: result?.status === 'Genuine' && result.symbol ? `Verified ${result.symbol} transfer` : 'Solana token transfer'
      }).url;
    } catch {
      return null;
    }
  }, [mode, mint, wallet, verifiedMint, normalizedAmount, amountError, result?.status, result?.symbol]);

  const scoreValue = typeof result?.score === 'number' ? Math.max(0, Math.min(100, result.score)) : null;
  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    scoreValue !== null ? ringCircumference * (1 - scoreValue / 100) : ringCircumference;

  const sparklineGeometry = useMemo(() => {
    const pts = result?.market?.sparkline;
    if (!pts || pts.length < 2) return null;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min || min * 0.01 || 1;
    const w = 320;
    const h = 44;
    const coords = pts
      .map((val, idx) => {
        const x = (idx / (pts.length - 1)) * w;
        const y = h - 4 - ((val - min) / span) * (h - 8);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { coords, min, max };
  }, [result?.market?.sparkline]);

  const summaryText = useMemo(() => {
    if (!result) return statusCopy.text;
    const namePart = result.tokenName ? `${result.tokenName}${result.symbol ? ` (${result.symbol})` : ''}` : mint.trim();
    const pricePart = typeof result.market?.priceUsd === 'number' ? ` · ${formatUsd(result.market.priceUsd)}` : '';
    const scorePart = scoreValue !== null ? ` · Score ${scoreValue}/100` : '';
    return `Handshake [${statusCopy.label}] ${namePart}${pricePart}${scorePart} — ${mint.trim()}`;
  }, [result, statusCopy.label, statusCopy.text, mint, scoreValue]);

  function markCopied(key: string) {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  }

  function recordRecent(mintAddr: string, label: string) {
    setRecent((prev) => {
      const next = [{ mint: mintAddr, label }, ...prev.filter((item) => item.mint !== mintAddr)].slice(0, 5);
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  async function runInspection(targetMint: string) {
    const trimmed = targetMint.trim();
    if (!trimmed) return;
    if (!isValidMintFormat(trimmed)) {
      setInputError('Enter a valid canonical Solana mint address (32–44 Base58 characters).');
      return;
    }
    mintRef.current = trimmed;
    const requestId = ++requestIdRef.current;
    setInputError(null);
    setChecking(true);
    setImgFailed(false);
    setStatus('NotConfigured');
    setResult(null);
    setVerifiedMint(null);
    try {
      const next = await handshakeService.verifyTokenAddress({ address: trimmed, network: 'solana' });
      if (requestId !== requestIdRef.current || mintRef.current !== trimmed) return;
      setResult(next);
      setStatus(next.status);
      const hasMintAuthorityCheck = next.checks?.some((check) => check.code === 'ACTIVE_MINT_AUTHORITY' || check.code === 'REVOKED_MINT_AUTHORITY');
      const hasFreezeAuthorityCheck = next.checks?.some((check) => check.code === 'ACTIVE_FREEZE_AUTHORITY' || check.code === 'REVOKED_FREEZE_AUTHORITY');
      setVerifiedMint(next.status === 'Genuine' && hasMintAuthorityCheck && hasFreezeAuthorityCheck ? trimmed : null);
      recordRecent(trimmed, next.symbol ?? next.tokenName ?? shorten(trimmed));
    } catch {
      if (requestId !== requestIdRef.current || mintRef.current !== trimmed) return;
      setStatus('Unknown');
    } finally {
      if (requestId === requestIdRef.current) setChecking(false);
    }
  }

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

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Handshake signal card', text: summaryText });
        markCopied('share');
        return;
      }
    } catch {
      // Fall back to clipboard copy.
    }
    if (await copyTextSafe(summaryText)) {
      markCopied('share');
    }
  }

  function clear() {
    invalidateInspection();
    mintRef.current = '';
    setMint('');
    setAmount('');
    setInputError(null);
    setCopiedKey(null);
  }

  const state = checking
    ? 'loading'
      : status === 'Genuine'
        ? 'genuine'
        : status === 'Caution'
          ? 'caution'
        : status === 'LookalikeRisk'
        ? 'risk'
        : status === 'Unknown'
          ? 'unknown'
          : 'empty';

  const positiveChecks = (result?.checks ?? []).filter((c) => c.severity === 'positive');
  const riskFlags = (result?.checks ?? []).filter((c) => c.severity !== 'positive');
  const activeMint = mint.trim();

  return (
    <main className="shell" id="top" data-legacy-empty="No blockchain lookup has run">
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
          <button className="connect-button" onClick={connect} disabled={connecting}>
            {connecting ? 'Connecting…' : wallet ? shorten(walletAddress(wallet) ?? wallet.account.address) : 'Connect wallet'}
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            Decision support for Solana token transfers
          </p>
          <h1>See the signal before you sign.</h1>
          <p className="subtitle">
            Verify any Solana mint before it moves. Handshake combines token identity, CoinGecko market context, and
            Helius on-chain authority checks in one calm decision card.
          </p>
          <div className="hero-trust-row">
            <span>
              <i>✓</i> Read-only inspection
            </span>
            <span>
              <i>✓</i> Zero private keys
            </span>
            <span>
              <i>✓</i> CoinGecko × Solana live evidence
            </span>
          </div>
        </div>

        <aside className="hero-preview" aria-label="Signal comparison preview">
          <div className="hero-preview-head">
            <span>Signal Card Preview</span>
            <span>Mainnet</span>
          </div>
          <div className="preview-item">
            <div>
              <strong>USD Coin · USDC</strong>
              <small>Verified issuer · CoinGecko × Solana · $1.00</small>
            </div>
            <span className="pill pill-genuine">Genuine · 100</span>
          </div>
          <div className="preview-item">
            <div>
              <strong>Lookalike / Thin Mint</strong>
              <small>Active mint authority · Symbol mismatch</small>
            </div>
            <span className="pill pill-risk">Caution · 40</span>
          </div>
          <div className="preview-item">
            <div>
              <strong>Unverified Address</strong>
              <small>Missing market &amp; asset evidence</small>
            </div>
            <span className="pill pill-unknown">Unknown</span>
          </div>
        </aside>
      </section>

      <section className="workspace" aria-label="Signal card workspace">
        <div className="section-intro">
          <div>
            <p className="section-label">01 / CHECK</p>
            <h2>Inspect a token before it moves.</h2>
          </div>
          <p className="section-helper">One canonical mint. Three evidence lanes. No transaction is created.</p>
        </div>

        <div className="mode-bar">
          <div className="mode-switch" role="tablist" aria-label="Transfer mode">
            <button
              className={mode === 'send' ? 'active' : ''}
              onClick={() => setMode('send')}
              role="tab"
              aria-selected={mode === 'send'}
            >
              Send
            </button>
            <button
              className={mode === 'receive' ? 'active' : ''}
              onClick={() => setMode('receive')}
              role="tab"
              aria-selected={mode === 'receive'}
            >
              Receive
            </button>
          </div>

          {recent.length > 0 && (
            <div className="recent-row" aria-label="Recent inspections">
              <span>Recent:</span>
              {recent.map((item) => (
                <button
                  key={item.mint}
                  type="button"
                  className="recent-chip"
                  onClick={() => {
                    setMint(item.mint);
                    void runInspection(item.mint);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="workspace-grid">
          <div className="form-card">
            <div className="card-heading">
              <div>
                <p className="card-kicker">INPUT / {mode.toUpperCase()}</p>
                <h2>{mode === 'send' ? 'Send assets' : 'Receive assets'}</h2>
              </div>
              <span className={`connection-state ${wallet ? 'is-connected' : ''}`}>
                <span className="status-dot" />
                {wallet ? 'Wallet connected' : 'Read-only mode'}
              </span>
            </div>

            {walletError && (
              <p role="alert" className="wallet-error">
                {walletError}
              </p>
            )}

            <label htmlFor="mint">
              Solana mint address<span className="required">*</span>
            </label>
            <div className="address-field">
              <input
                id="mint"
                value={mint}
                onChange={(event) => {
                  const value = event.target.value;
                  mintRef.current = value;
                  setMint(value);
                  setInputError(null);
                  invalidateInspection();
                }}
                placeholder="Paste a canonical Solana mint address"
                autoComplete="off"
                spellCheck="false"
                aria-describedby="mint-note"
              />
              <div className="field-actions">
                <button
                  type="button"
                  className="mini-btn"
                  onClick={async () => {
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip) {
                        mintRef.current = clip.trim();
                        setMint(clip.trim());
                        setInputError(null);
                        invalidateInspection();
                      }
                    } catch {
                      setInputError('Clipboard paste unavailable — paste with Ctrl+V / Cmd+V.');
                    }
                  }}
                >
                  Paste
                </button>
                {mint && (
                  <button type="button" className="mini-btn" onClick={clear}>
                    Clear
                  </button>
                )}
              </div>
            </div>

            {inputError && (
              <p role="alert" className="input-error">
                {inputError}
              </p>
            )}

            <div className="preset-row" aria-label="Sample mints">
              <span className="preset-label">Try sample:</span>
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`preset-chip ${activeMint === preset.mint ? 'active' : ''} ${preset.caution ? 'preset-caution' : ''}`}
                  onClick={() => {
                    setMint(preset.mint);
                    void runInspection(preset.mint);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="field-meta" id="mint-note">
              <span>Network</span>
              <strong>Solana mainnet</strong>
            </div>

            <div className="amount-row">
              <div>
                <label htmlFor="amount">Transfer amount (optional)</label>
                <input
                  id="amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                />
                {amountError && <p role="alert" className="input-error">{amountError}</p>}
              </div>
              <div>
                <label>Estimated value</label>
                <div className="read-only">{estimatedUsd !== null ? `~${formatUsd(estimatedUsd)}` : '—'}</div>
              </div>
            </div>

            <button
              className="primary-button"
              onClick={() => void runInspection(mint)}
              disabled={!mint.trim() || checking}
            >
              {checking ? 'Inspecting…' : 'Inspect this mint'}
              <span aria-hidden="true">→</span>
            </button>

            {mode === 'send' ? (
              <div className="context-panel">
                <p className="context-panel-title">Pre-Sign Safety Checklist</p>
                <ul className="checklist">
                  <li>Confirm exact mint address matches the issuer, not just name or logo.</li>
                  <li>Verify Mint &amp; Freeze authorities before sending large amounts.</li>
                  {estimatedUsd !== null && estimatedUsd >= 500 && status !== 'Genuine' && (
                    <li>
                      <strong>Warning:</strong> High transfer estimate (~{formatUsd(estimatedUsd)}) on an unverified
                      mint.
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <div className="context-panel">
                <p className="context-panel-title">Solana Pay Request URI</p>
                {solanaPayUri ? (
                  <div className="pay-uri-box">
                    <code title={solanaPayUri}>{solanaPayUri}</code>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={async () => {
                        if (await copyTextSafe(solanaPayUri)) markCopied('pay-uri');
                      }}
                    >
                      {copiedKey === 'pay-uri' ? 'Copied ✓' : 'Copy URI'}
                    </button>
                  </div>
                ) : (
                  <p className="checklist">
                    {!wallet
                      ? 'Connect a Solana wallet to choose the receive recipient.'
                      : verifiedMint !== mint.trim()
                        ? 'Inspect this mint and confirm both authority checks before generating a verified request URI.'
                        : amountError ?? 'Enter a valid mint address above to generate a Solana Pay URI.'}
                  </p>
                )}
              </div>
            )}

            <p className="privacy">
              <i aria-hidden="true">i</i>
              <span>Your mint is sent only to the verification endpoint. No private key ever leaves your device.</span>
            </p>
          </div>

          <div className={`result-card result-${state}`} aria-live="polite">
            <div className="result-top">
              <span className="result-step">02 / SIGNAL CARD</span>
              <span className={`result-state ${freshnessStateClass}`}>
                <span className="state-dot" />
                {checking ? 'Inspecting…' : hasSignal ? freshLabel : 'Standby'}
              </span>
            </div>

            {!hasSignal && !checking && (
              <>
                <div className="signal-verdict-banner">
                  <div className="verdict-icon">—</div>
                  <div>
                    <strong>Ready to inspect a Solana mint</strong>
                    <p>
                      Paste a mint address or click a sample token on the left. Handshake checks identity, market
                      depth, and on-chain authorities.
                    </p>
                  </div>
                </div>
                <div className="empty-lanes">
                  <p className="empty-lanes-title">Three verification lanes</p>
                  <div className="lane-grid">
                    <div className="lane-item">
                      <strong>1. Token Identity &amp; Symbol Match</strong>
                      <p>Cross-checks CoinGecko token registry against Helius DAS on-chain metadata.</p>
                    </div>
                    <div className="lane-item">
                      <strong>2. CoinGecko Market Context</strong>
                      <p>Inspects USD price, 24h change, market cap, 24h volume, and 7-day trend.</p>
                    </div>
                    <div className="lane-item">
                      <strong>3. Helius On-Chain Authorities</strong>
                      <p>Checks Mint Authority, Freeze Authority, decimals, supply, and top-10 concentration.</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {checking && (
              <div className="loading-line">
                <span className="spinner" />
                <span>Querying CoinGecko market context and Helius on-chain asset evidence…</span>
              </div>
            )}

            {hasSignal && !checking && (
              <>
                <div className="signal-top-row">
                  <div className="token-identity-head">
                    {result?.status === 'Genuine' && result.imageUrl && !imgFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={result.imageUrl}
                        alt={result.tokenName ?? 'Token logo'}
                        className="token-avatar"
                        onError={() => setImgFailed(true)}
                      />
                    ) : (
                      <div className="token-avatar" aria-hidden="true">
                        {(result?.symbol ?? result?.tokenName ?? '?').slice(0, 3).toUpperCase()}
                      </div>
                    )}
                    <div className="token-title-wrap">
                      <h3>
                        <span>{result?.tokenName ?? 'Unrecognized Mint'}</span>
                        {result?.symbol && <span className="ticker-tag">{result.symbol}</span>}
                      </h3>
                      <div className="mint-sub">
                        <span>{shorten(activeMint)}</span>
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={async () => {
                            if (await copyTextSafe(activeMint)) markCopied('mint');
                          }}
                        >
                          {copiedKey === 'mint' ? 'Copied ✓' : 'Copy mint'}
                        </button>
                        <a
                          href={`https://solscan.io/token/${encodeURIComponent(activeMint)}`}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Solscan ↗
                        </a>
                      </div>
                    </div>
                  </div>

                  <div className="score-badge" title="Trust score based on CoinGecko & Helius evidence">
                    <div className="score-ring">
                      <svg width="50" height="50" viewBox="0 0 50 50">
                        <circle cx="25" cy="25" r={ringRadius} fill="none" stroke="#e4ebe6" strokeWidth="4.5" />
                        <circle
                          cx="25"
                          cy="25"
                          r={ringRadius}
                          fill="none"
                          stroke={state === 'genuine' ? '#146947' : state === 'risk' ? '#b45a2d' : '#7f8c86'}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringDashOffset}
                        />
                      </svg>
                      <span>{scoreValue !== null ? scoreValue : '—'}</span>
                    </div>
                  </div>
                </div>

                <div className="signal-verdict-banner">
                  <div className="verdict-icon">{state === 'genuine' ? '✓' : state === 'risk' ? '!' : '?'}</div>
                  <div>
                    <strong>{statusCopy.label}</strong>
                    <p>{statusCopy.text}</p>
                  </div>
                </div>

                <div className="metric-grid">
                  <div className="metric-box">
                    <span>Price USD</span>
                    <strong>{formatUsd(result?.market?.priceUsd)}</strong>
                  </div>
                  <div className="metric-box">
                    <span>24h Change</span>
                    <strong
                      className={
                        typeof result?.market?.change24h === 'number'
                          ? result.market.change24h >= 0
                            ? 'delta-up'
                            : 'delta-down'
                          : ''
                      }
                    >
                      {typeof result?.market?.change24h === 'number'
                        ? `${result.market.change24h >= 0 ? '+' : ''}${result.market.change24h.toFixed(2)}%`
                        : '—'}
                    </strong>
                  </div>
                  <div className="metric-box">
                    <span>Market Cap</span>
                    <strong>{formatUsd(result?.market?.marketCapUsd)}</strong>
                  </div>
                  <div className="metric-box">
                    <span>24h Volume</span>
                    <strong>{formatUsd(result?.market?.volume24hUsd)}</strong>
                  </div>
                </div>

                {sparklineGeometry && (
                  <div className="sparkline-box">
                    <div className="sparkline-head">
                      <span>CoinGecko 7d USD Trend</span>
                      <span>
                        {formatUsd(sparklineGeometry.min)} – {formatUsd(sparklineGeometry.max)}
                      </span>
                    </div>
                    <svg className="sparkline-svg" viewBox="0 0 320 44" preserveAspectRatio="none">
                      <polyline
                        fill="none"
                        stroke="#146947"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={sparklineGeometry.coords}
                      />
                    </svg>
                  </div>
                )}

                <div className="onchain-grid">
                  <div className="onchain-pill-box">
                    <span>Mint Authority</span>
                    <strong
                      className={
                        result?.onChain?.mintAuthority === null
                          ? 'auth-safe'
                          : result?.onChain?.mintAuthority
                            ? 'auth-warn'
                            : ''
                      }
                    >
                      {result?.onChain?.mintAuthority === null
                        ? 'Revoked ✓'
                        : result?.onChain?.mintAuthority
                          ? 'Active !'
                          : '—'}
                    </strong>
                  </div>
                  <div className="onchain-pill-box">
                    <span>Freeze Authority</span>
                    <strong
                      className={
                        result?.onChain?.freezeAuthority === null
                          ? 'auth-safe'
                          : result?.onChain?.freezeAuthority
                            ? 'auth-warn'
                            : ''
                      }
                    >
                      {result?.onChain?.freezeAuthority === null
                        ? 'Revoked ✓'
                        : result?.onChain?.freezeAuthority
                          ? 'Active !'
                          : '—'}
                    </strong>
                  </div>
                  <div className="onchain-pill-box">
                    <span>
                      Top-10 Holders{' '}
                      {typeof result?.onChain?.top10Share === 'number'
                        ? `(${(result.onChain.top10Share * 100).toFixed(1)}%)`
                        : ''}
                    </span>
                    {typeof result?.onChain?.top10Share === 'number' ? (
                      <div className="conc-bar">
                        <div
                          className={`conc-fill ${result.onChain.top10Share > 0.5 ? 'warn' : ''}`}
                          style={{ width: `${Math.min(100, Math.max(4, result.onChain.top10Share * 100))}%` }}
                        />
                      </div>
                    ) : (
                      <strong>{result?.decimals !== undefined ? `${result.decimals} dec · ${formatCompact(result.supplyUi)}` : '—'}</strong>
                    )}
                  </div>
                </div>

                {positiveChecks.length > 0 && (
                  <div className="checks-section">
                    <div className="evidence-heading">
                      <span>Passed Checks ({positiveChecks.length})</span>
                      <span>Checked {formatTime(result?.checkedAt)}</span>
                    </div>
                    <div className="check-list">
                      {positiveChecks.map((item) => (
                        <div className="check-row sev-positive" key={item.code}>
                          <div className="check-left">
                            <span className="check-badge">✓</span>
                            <div>
                              <strong>{item.label}</strong>
                              <small>{item.detail}</small>
                            </div>
                          </div>
                          <span className="check-source">{item.source}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {riskFlags.length > 0 && (
                  <div className="checks-section">
                    <div className="evidence-heading">
                      <span>Risk Flags &amp; Gaps ({riskFlags.length})</span>
                      <span>{result?.confidence !== null && result?.confidence !== undefined ? `${result.confidence}% coverage` : ''}</span>
                    </div>
                    <div className="check-list">
                      {riskFlags.map((item) => (
                        <div className={`check-row sev-${item.severity}`} key={item.code}>
                          <div className="check-left">
                            <span className="check-badge">!</span>
                            <div>
                              <strong>{item.label}</strong>
                              <small>{item.detail}</small>
                            </div>
                          </div>
                          <span className="check-source">{item.source}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="card-actions">
                  <button
                    type="button"
                    onClick={async () => {
                      if (await copyTextSafe(summaryText)) markCopied('summary');
                    }}
                  >
                    {copiedKey === 'summary' ? 'Copied ✓' : 'Copy summary'}
                  </button>
                  <button type="button" onClick={share}>
                    {copiedKey === 'share' ? 'Shared ✓' : 'Share'}
                  </button>
                  {result?.coingeckoUrl && (
                    <a href={result.coingeckoUrl} target="_blank" rel="noreferrer noopener">
                      CoinGecko ↗
                    </a>
                  )}
                  <button type="button" onClick={clear}>
                    Clear signal
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="provenance-bar" aria-label="Provenance">
        <span>PROVENANCE</span>
        <strong>CoinGecko</strong>
        <i>×</i>
        <strong>Solana</strong>
        <small>Live token, market, and on-chain evidence returned directly from configured providers.</small>
      </section>

      <section className="team-cta">
        <div>
          <p className="card-kicker">03 / FOR TEAMS</p>
          <h2>Build trust into every transfer.</h2>
          <p>Explore the open-source verification engine or contact us about wallet &amp; API integrations.</p>
        </div>
        <div className="team-actions">
          <a className="team-btn-primary" href="mailto:hello@sieralabs.com">
            hello@sieralabs.com ↗
          </a>
          <a
            className="team-btn-secondary"
            href="https://github.com/sieralabs/handshake"
            target="_blank"
            rel="noreferrer noopener"
          >
            GitHub Repo ↗
          </a>
        </div>
      </section>

      <section className="faq-section" aria-labelledby="faq-title">
        <div className="faq-heading">
          <p className="section-label">04 / FAQ</p>
          <h2 id="faq-title">Questions before you inspect</h2>
        </div>
        <div className="faq-list">
          {FAQS.map((item) => {
            const isOpen = openFaq === item.q;
            return (
              <details
                key={item.q}
                open={isOpen}
                onToggle={(e) => {
                  const target = e.currentTarget;
                  if (target.open) setOpenFaq(item.q);
                  else if (openFaq === item.q) setOpenFaq(null);
                }}
              >
                <summary aria-expanded={isOpen}>
                  {item.q}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{item.a}</p>
              </details>
            );
          })}
        </div>
      </section>

      <footer>
        <span>A clearer signal for careful transfers</span>
        <span className="footer-rule" />
        <a href="mailto:hello@sieralabs.com">hello@sieralabs.com</a>
        <a href="https://github.com/sieralabs/handshake" target="_blank" rel="noreferrer noopener">
          github.com/sieralabs/handshake
        </a>
        <span>HANDSHAKE / 2026</span>
      </footer>
    </main>
  );
}
