'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildSolanaPayTransferRequest } from '../lib/solana/pay';
import { walletAddress, type WalletSelection } from '../lib/solana/wallet';
import { handshakeService, isIssuerManagedCaution, type TokenVerificationResult, type VerificationStatus } from '../lib/handshake-service';
import { RECENT_STORAGE_KEY } from '../lib/handshake-content';
import { copyTextSafe, formatUsd, isValidMintFormat, shareUrlFor, shorten, type RecentEntry } from '../lib/format';

export type WorkspaceMode = 'inspect' | 'send' | 'receive';

interface UseMintInspectionOptions {
  wallet: WalletSelection | null;
  onResetSend: () => void;
}

export function useMintInspection({ wallet, onResetSend }: UseMintInspectionOptions) {
  const [mode, setMode] = useState<WorkspaceMode>('inspect');
  const [mint, setMint] = useState('');
  const [amount, setAmount] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [status, setStatus] = useState<VerificationStatus>('NotConfigured');
  const [result, setResult] = useState<TokenVerificationResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [verifiedMint, setVerifiedMint] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const mintRef = useRef('');
  const toastTimerRef = useRef<number | undefined>(undefined);
  const onResetSendRef = useRef(onResetSend);
  onResetSendRef.current = onResetSend;

  function invalidateInspection() {
    onResetSendRef.current();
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
    const shared = new URLSearchParams(window.location.search).get('mint')?.trim();
    if (shared && isValidMintFormat(shared)) {
      setMint(shared);
      void runInspection(shared);
    }
    // Run once on mount for shared ?mint= links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  const statusCopy = useMemo(() => {
    const activeMint = Boolean(result?.onChain?.mintAuthority);
    const activeFreeze = Boolean(result?.onChain?.freezeAuthority);
    const revokedMint = result?.onChain?.mintAuthority === null;
    const revokedFreeze = result?.onChain?.freezeAuthority === null;
    const bothRevoked = revokedMint && revokedFreeze;
    const hasSymbolMismatch = Boolean(result?.checks?.some((c) => c.code === 'SYMBOL_MISMATCH'));
    const hasNoMarket = Boolean(result?.checks?.some((c) => c.code === 'NO_MARKET'));
    const hasPermDelegate = Boolean(result?.checks?.some((c) => c.code === 'PERMANENT_DELEGATE'));
    const hasUnknownPermDelegate = Boolean(
      result?.checks?.some((c) => c.code === 'PERMANENT_DELEGATE_UNKNOWN')
    );

    const issuerManagedCaution = isIssuerManagedCaution(result);

    const cautionText =
      activeMint && activeFreeze
        ? issuerManagedCaution
          ? `CoinGecko pricing and RPC evidence returned with no listed lookalike match; score is ${result?.score ?? 40}/100 because Mint (−30) and Freeze (−30) keys remain active on-chain (expected on issuer-controlled assets like Circle USDC).`
          : hasSymbolMismatch
            ? `Mint (−30), Freeze (−30), and CoinGecko vs on-chain symbol mismatch (−25) lower this score (${result?.score ?? '—'}/100) — verify canonical identity before signing.`
            : hasPermDelegate
              ? 'Active Mint/Freeze keys plus a Token-2022 permanent delegate were detected — issuer keys can mint, freeze, or transfer holder balances.'
              : 'Mint (−30) and Freeze (−30) authorities are active, leaving 0/60 authority points — issuer keys can mint or freeze balances.'
        : activeMint
          ? 'Active mint authority (-30 pts) — issuer can mint additional supply even when market identity is valid.'
          : activeFreeze
            ? 'Active freeze authority (-30 pts) — issuer key can freeze holder accounts before or after delivery.'
            : hasPermDelegate
              ? 'Token-2022 permanent delegate detected — a delegated authority can transfer or burn holder tokens.'
              : hasUnknownPermDelegate
                ? 'Token-2022 permanent delegate status could not be confirmed from the fetched mint extensions.'
                : hasSymbolMismatch
                  ? 'On-chain and CoinGecko ticker symbols diverge (-25 pts); verify canonical wrapped/SOL parity before signing.'
                  : 'The mint identity may be valid, but the returned evidence includes active authority or coverage flags.';

    return {
      NotConfigured: {
        label: 'Awaiting mint',
        text: 'Select a sample token or paste any Solana mint address to inspect identity, liquidity, and on-chain authorities.'
      },
      Genuine: {
        label: 'Genuine signal',
        text: bothRevoked
          ? 'Mint & freeze authorities are revoked (60/60 authority pts); CoinGecko market context and Solana RPC evidence align cleanly.'
          : 'CoinGecko market context and Solana RPC evidence align cleanly; no active mint or freeze authority was reported.'
      },
      Caution: {
        label: issuerManagedCaution ? 'Caution · issuer keys active' : 'Caution · active risk',
        text: cautionText
      },
      LookalikeRisk: {
        label: 'Lookalike / caution',
        text: hasNoMarket
          ? 'Spoof override — no CoinGecko market price was returned (0/40 market points), and KNOWN_LOOKALIKE blocks approval regardless of numeric score.'
          : 'Spoof override — KNOWN_LOOKALIKE blocks approval fail-closed regardless of numeric evidence score.'
      },
      Unknown: {
        label: 'Unknown',
        text: result?.message || 'This mint could not be verified. No transaction was created.'
      }
    }[status];
  }, [status, result]);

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

  const normalizedAmount = amount.trim();
  const amountError =
    normalizedAmount && !/^\d+(?:\.\d+)?$/.test(normalizedAmount)
      ? 'Enter a non-negative amount using a dot for decimals and no commas, or leave it blank.'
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
  const ringDashOffset = scoreValue !== null ? ringCircumference * (1 - scoreValue / 100) : ringCircumference;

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
    const first = pts[0];
    const last = pts[pts.length - 1];
    const changePct = first > 0 ? ((last - first) / first) * 100 : null;
    return { coords, min, max, first, last, count: pts.length, changePct };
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
      const hasMintAuthorityCheck = next.checks?.some(
        (check) => check.code === 'ACTIVE_MINT_AUTHORITY' || check.code === 'REVOKED_MINT_AUTHORITY'
      );
      const hasFreezeAuthorityCheck = next.checks?.some(
        (check) => check.code === 'ACTIVE_FREEZE_AUTHORITY' || check.code === 'REVOKED_FREEZE_AUTHORITY'
      );
      setVerifiedMint(next.status === 'Genuine' && hasMintAuthorityCheck && hasFreezeAuthorityCheck ? trimmed : null);
      recordRecent(trimmed, next.symbol ?? next.tokenName ?? shorten(trimmed));
    } catch {
      if (requestId !== requestIdRef.current || mintRef.current !== trimmed) return;
      setStatus('Unknown');
    } finally {
      if (requestId === requestIdRef.current) setChecking(false);
    }
  }

  function showToast(message: string) {
    window.clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }

  const activeMint = mint.trim();

  async function share() {
    if (!isValidMintFormat(activeMint)) return;
    const url = shareUrlFor(activeMint);
    if (await copyTextSafe(url)) {
      markCopied('share');
      showToast(`Link copied: ${url}`);
    } else {
      showToast(`Copy unavailable. Share this link: ${url}`);
    }
  }

  function clear() {
    invalidateInspection();
    mintRef.current = '';
    setMint('');
    setAmount('');
    setInputError(null);
    setCopiedKey(null);
    setToast(null);
  }

  const state: 'loading' | 'genuine' | 'caution' | 'risk' | 'unknown' | 'empty' = checking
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

  return {
    mode,
    setMode,
    mint,
    setMint,
    mintRef,
    activeMint,
    amount,
    setAmount,
    normalizedAmount,
    amountError,
    estimatedUsd,
    inputError,
    setInputError,
    status,
    result,
    checking,
    copiedKey,
    markCopied,
    imgFailed,
    setImgFailed,
    recent,
    verifiedMint,
    toast,
    statusCopy,
    hasSignal,
    freshLabel,
    freshnessStateClass,
    solanaPayUri,
    scoreValue,
    ringRadius,
    ringCircumference,
    ringDashOffset,
    sparklineGeometry,
    summaryText,
    state,
    positiveChecks,
    riskFlags,
    runInspection,
    invalidateInspection,
    share,
    clear
  };
}
