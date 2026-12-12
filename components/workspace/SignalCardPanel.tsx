'use client';

import { useState } from 'react';
import './signal-card.css';
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { isIssuerManagedCaution, type TokenVerificationResult } from '../../lib/handshake-service';
import type { SignalCheck } from '../../lib/signal-card';
import type { WorkspaceMode } from '../../hooks/useMintInspection';
import { copyTextSafe, formatSupply, formatTime, formatUsd, shorten } from '../../lib/format';

const SPL_TOKEN_PROGRAM = TOKEN_PROGRAM_ID.toBase58();
const SPL_TOKEN_2022_PROGRAM = TOKEN_2022_PROGRAM_ID.toBase58();

function formatTokenStandard(programId: string | undefined): { label: string; isToken2022: boolean } {
  if (!programId) return { label: '—', isToken2022: false };
  if (programId === SPL_TOKEN_2022_PROGRAM) return { label: 'Token-2022', isToken2022: true };
  if (programId === SPL_TOKEN_PROGRAM) return { label: 'SPL Token', isToken2022: false };
  return { label: shorten(programId), isToken2022: false };
}

interface SparklineGeometry {
  coords: string;
  min: number;
  max: number;
  first: number;
  last: number;
  count: number;
  changePct: number | null;
}

function describeSparkline(sparkline: SparklineGeometry): string {
  const direction =
    sparkline.last > sparkline.first ? 'upward' : sparkline.last < sparkline.first ? 'downward' : 'flat';
  const pct =
    sparkline.changePct !== null
      ? ` (${sparkline.changePct >= 0 ? '+' : ''}${sparkline.changePct.toFixed(1)}%)`
      : '';
  return `7-day price trend is ${direction}${pct} from ${formatUsd(sparkline.first)} to ${formatUsd(sparkline.last)}, ranging ${formatUsd(sparkline.min)} to ${formatUsd(sparkline.max)} across ${sparkline.count} samples.`;
}

interface SignalCardPanelProps {
  mode: WorkspaceMode;
  state: 'loading' | 'genuine' | 'caution' | 'risk' | 'unknown' | 'empty';
  hasSignal: boolean;
  checking: boolean;
  freshLabel: string;
  freshnessStateClass: string;
  activeMint: string;
  result: TokenVerificationResult | null;
  statusCopy: { label: string; text: string };
  imgFailed: boolean;
  copiedKey: string | null;
  scoreValue: number | null;
  ringRadius: number;
  ringCircumference: number;
  ringDashOffset: number;
  sparklineGeometry: SparklineGeometry | null;
  positiveChecks: SignalCheck[];
  riskFlags: SignalCheck[];
  summaryText: string;
  toast: string | null;
  onImageError: () => void;
  onMarkCopied: (key: string) => void;
  onShare: () => void;
  onClear: () => void;
  onProceedToSend: () => void;
}

export function SignalCardPanel({
  mode,
  state,
  hasSignal,
  checking,
  freshLabel,
  freshnessStateClass,
  activeMint,
  result,
  statusCopy,
  imgFailed,
  copiedKey,
  scoreValue,
  ringRadius,
  ringCircumference,
  ringDashOffset,
  sparklineGeometry,
  positiveChecks,
  riskFlags,
  summaryText,
  toast,
  onImageError,
  onMarkCopied,
  onShare,
  onClear,
  onProceedToSend
}: SignalCardPanelProps) {
  const [loadedImageUrl, setLoadedImageUrl] = useState<string | null>(null);
  const avatarLabel = (result?.symbol ?? result?.tokenName ?? '?').slice(0, 3).toUpperCase();
  const showImage = Boolean(result?.status === 'Genuine' && result.imageUrl && !imgFailed);
  const imageReady = showImage && loadedImageUrl === result?.imageUrl;

  const activeMintAuth = Boolean(result?.onChain?.mintAuthority);
  const activeFreezeAuth = Boolean(result?.onChain?.freezeAuthority);
  const bothRevoked = result?.onChain?.mintAuthority === null && result?.onChain?.freezeAuthority === null;
  const hasPermDelegate = Boolean(result?.checks?.some((c) => c.code === 'PERMANENT_DELEGATE'));
  const hasUnknownPermDelegate = Boolean(result?.checks?.some((c) => c.code === 'PERMANENT_DELEGATE_UNKNOWN'));
  const hasSymbolMismatch = Boolean(result?.checks?.some((c) => c.code === 'SYMBOL_MISMATCH'));
  const hasNoMarket = Boolean(result?.checks?.some((c) => c.code === 'NO_MARKET'));
  const issuerManagedCaution = isIssuerManagedCaution(result);
  const verdictScoreNote =
    state === 'genuine'
      ? bothRevoked
        ? `Score ${scoreValue ?? 100} = +40 Market +40 RPC +20 ID (60/60 authority pts · revoked)`
        : null
      : state === 'risk'
        ? hasNoMarket
          ? `Override: KNOWN_LOOKALIKE · Score (${scoreValue ?? '—'}) reflects 0/40 market pts and never clears a spoof block`
          : `Override: KNOWN_LOOKALIKE · Numeric score (${scoreValue ?? '—'}) never clears a copycat block`
        : state === 'caution' && activeMintAuth && activeFreezeAuth
          ? issuerManagedCaution
            ? 'Priced market & RPC returned (no listed lookalike) · Active Mint (−30) & Freeze (−30) keys leave 0/60 authority pts'
            : hasSymbolMismatch
              ? 'Authority deductions (−60) + symbol divergence (−25) applied'
              : hasPermDelegate
                ? 'Authority deductions (−60) + Token-2022 permanentDelegate override'
                : 'Authority deductions: −30 Mint · −30 Freeze (0/60 authority pts)'
          : state === 'caution' && (activeMintAuth || activeFreezeAuth)
            ? 'Authority penalty (−30 pts) applied · Explicit confirmation required'
            : state === 'caution' && hasPermDelegate
              ? 'Extension override: Token-2022 permanentDelegate detected · Confirmation required'
              : state === 'caution' && hasUnknownPermDelegate
                ? 'Extension override: Token-2022 permanentDelegate status unconfirmed'
                : state === 'caution' && hasSymbolMismatch
                  ? bothRevoked
                    ? 'Symbol divergence (−25 pts) · Mint & freeze revoked'
                    : 'Symbol divergence (−25 pts) applied'
                  : null;

  return (
    <div id="lanes" className={`result-card result-${state}`} aria-live="polite">
      <div className="result-top">
        <span className="result-step">SIGNAL REPORT</span>
        <span className={`result-state ${freshnessStateClass}`}>
          <span className="state-dot" />
          {checking ? 'Inspecting…' : hasSignal ? freshLabel : 'Standby'}
        </span>
      </div>

      {checking && (
        <div className="loading-line">
          <span className="spinner" />
          <span>Querying CoinGecko market context and Solana on-chain evidence…</span>
        </div>
      )}

      {hasSignal && !checking && (
        <>
          <div className="signal-top-row">
            <div className="token-identity-head">
              <div className="token-avatar" aria-hidden="true">
                <span>{avatarLabel}</span>
                {showImage && result?.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={result.imageUrl}
                    alt={result.tokenName ?? 'Token logo'}
                    className={`token-avatar-img ${imageReady ? 'is-loaded' : ''}`}
                    onLoad={() => setLoadedImageUrl(result.imageUrl ?? null)}
                    onError={onImageError}
                  />
                )}
              </div>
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
                      if (await copyTextSafe(activeMint)) onMarkCopied('mint');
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

            <div className="score-badge" title="Trust score based on CoinGecko & Solana evidence">
              <div className="score-ring">
                <svg width="50" height="50" viewBox="0 0 50 50">
                  <circle cx="25" cy="25" r={ringRadius} fill="none" stroke="rgba(243, 245, 248, 0.1)" strokeWidth="4.5" />
                  <circle
                    cx="25"
                    cy="25"
                    r={ringRadius}
                    fill="none"
                    stroke={state === 'genuine' ? '#8fbf8f' : state === 'risk' ? '#d97a6c' : state === 'caution' ? '#ffb366' : '#a2937f'}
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
            <div className="verdict-icon">{state === 'genuine' ? '✓' : state === 'risk' || state === 'caution' ? '!' : '?'}</div>
            <div>
              <strong>{statusCopy.label}</strong>
              <p>{statusCopy.text}</p>
              {verdictScoreNote && <span className="verdict-score-note">{verdictScoreNote}</span>}
            </div>
          </div>

          <div className="signal-body-grid">
            <div className="signal-col-market">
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
                <div className="metric-box" title="CoinGecko global market capitalization across all supported chains">
                  <span>Market Cap (All Chains)</span>
                  <strong>{formatUsd(result?.market?.marketCapUsd)}</strong>
                </div>
                <div className="metric-box">
                  <span>24h Volume</span>
                  <strong>{formatUsd(result?.market?.volume24hUsd)}</strong>
                </div>
              </div>
              <div className="data-attribution-strip">
                <div className="data-attribution-marks" aria-hidden="true">
                  <span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/coingecko-dark.png" alt="" height={20} />
                  </span>
                  <span className="attr-sep">×</span>
                  <span className="solana-inline-mark">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/solana-mark.png" alt="" width={14} height={14} />
                    <span>Solana Mainnet RPC</span>
                  </span>
                </div>
                <p className="data-attribution">
                  Market and holder data by{' '}
                  <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
                    CoinGecko
                  </a>
                  ; on-chain evidence via Solana RPC.
                </p>
              </div>

              {sparklineGeometry && (() => {
                const trendSummary = describeSparkline(sparklineGeometry);
                return (
                  <div className="sparkline-box">
                    <div className="sparkline-head">
                      <span>CoinGecko 7d USD Trend</span>
                      <span>
                        {formatUsd(sparklineGeometry.min)} – {formatUsd(sparklineGeometry.max)}
                      </span>
                    </div>
                    <svg
                      className="sparkline-svg"
                      viewBox="0 0 320 44"
                      preserveAspectRatio="none"
                      role="img"
                      aria-label={trendSummary}
                    >
                      <polyline
                        fill="none"
                        stroke="#8fbf8f"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={sparklineGeometry.coords}
                      />
                    </svg>
                    <span className="sr-only">{trendSummary}</span>
                  </div>
                );
              })()}
            </div>

            <div className="signal-col-checks">
              {(() => {
                const tokenStandard = formatTokenStandard(result?.onChain?.tokenProgram);
                const holderSourceLabel =
                  result?.onChain?.top10Source === 'coingecko'
                    ? 'via CoinGecko'
                    : result?.onChain?.top10Source === 'helius'
                      ? 'via Solana RPC'
                      : null;

                return (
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
                        {result?.onChain?.mintAuthority === null ? 'Revoked ✓' : result?.onChain?.mintAuthority ? 'Active !' : '—'}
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
                      <span>Token Standard</span>
                      <strong className={tokenStandard.isToken2022 ? 'auth-warn' : ''}>{tokenStandard.label}</strong>
                    </div>
                    <div className="onchain-pill-box" title="On-chain supply for this Solana SPL / Token-2022 mint">
                      <span>Total Supply (Solana)</span>
                      <strong>{formatSupply(result?.supplyUi)}</strong>
                    </div>
                    <div className="onchain-pill-box">
                      <span>
                        Top-10 Holders{' '}
                        {typeof result?.onChain?.top10Share === 'number'
                          ? `(${(result.onChain.top10Share * 100).toFixed(1)}% of supply)`
                          : ''}
                      </span>
                      {typeof result?.onChain?.top10Share === 'number' ? (
                        <>
                          <div className="conc-bar">
                            <div
                              className={`conc-fill ${result.onChain.top10Share > 0.5 ? 'warn' : ''}`}
                              style={{ width: `${Math.min(100, Math.max(4, result.onChain.top10Share * 100))}%` }}
                            />
                          </div>
                          {holderSourceLabel && <small className="holders-source-note">{holderSourceLabel}</small>}
                        </>
                      ) : (
                        <strong className="holders-unavailable">Holder data unavailable</strong>
                      )}
                    </div>
                    <div className="onchain-pill-box">
                      <span>Decimals</span>
                      <strong>{typeof result?.decimals === 'number' ? String(result.decimals) : '—'}</strong>
                    </div>
                  </div>
                );
              })()}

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
            </div>
          </div>

          <div className="card-actions">
            <button
              type="button"
              onClick={async () => {
                if (await copyTextSafe(summaryText)) onMarkCopied('summary');
              }}
            >
              {copiedKey === 'summary' ? 'Copied ✓' : 'Copy summary'}
            </button>
            <button type="button" onClick={onShare}>
              {copiedKey === 'share' ? 'Link copied ✓' : 'Share link'}
            </button>
            {result?.coingeckoUrl && (
              <a href={result.coingeckoUrl} target="_blank" rel="noreferrer noopener">
                CoinGecko ↗
              </a>
            )}
            <button type="button" onClick={onClear}>
              Clear signal
            </button>
            {mode === 'inspect' && (
              <button type="button" className="proceed-send-btn" onClick={onProceedToSend}>
                Proceed to Safe Send →
              </button>
            )}
          </div>
          {toast && (
            <p className="toast" role="status">
              {toast}
            </p>
          )}
        </>
      )}
    </div>
  );
}
