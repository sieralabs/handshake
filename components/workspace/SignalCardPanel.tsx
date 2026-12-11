'use client';

import { useState } from 'react';
import './signal-card.css';
import type { TokenVerificationResult } from '../../lib/handshake-service';
import type { SignalCheck } from '../../lib/signal-card';
import { copyTextSafe, formatTime, formatUsd, shorten } from '../../lib/format';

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
}

const SAMPLE_CURL = 'curl -s https://handshake.sieralabs.com/api/signal/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

export function SignalCardPanel({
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
  onClear
}: SignalCardPanelProps) {
  const [loadedImageUrl, setLoadedImageUrl] = useState<string | null>(null);
  const avatarLabel = (result?.symbol ?? result?.tokenName ?? '?').slice(0, 3).toUpperCase();
  const showImage = Boolean(result?.status === 'Genuine' && result.imageUrl && !imgFailed);
  const imageReady = showImage && loadedImageUrl === result?.imageUrl;

  return (
    <div id="lanes" className={`result-card result-${state}`} aria-live="polite">
      <div className="result-top">
        <span className="result-step">SIGNAL REPORT</span>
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
                Paste a mint address or select a sample on the left. Handshake checks identity, market depth, and
                on-chain authorities.
              </p>
            </div>
          </div>

          <div className="empty-lanes">
            <p className="empty-lanes-title">Three verification lanes</p>
            <div className="lane-grid">
              <div className="lane-item">
                <span className="lane-num">01</span>
                <div>
                  <strong>Token Identity &amp; Symbol Match</strong>
                  <p>Cross-checks CoinGecko token registry against Helius DAS on-chain metadata &amp; lookalike entries.</p>
                </div>
              </div>
              <div className="lane-item">
                <span className="lane-num">02</span>
                <div>
                  <strong>CoinGecko Market Context</strong>
                  <p>Inspects live USD price, 24h change, market cap, 24h volume, and 7-day trend.</p>
                </div>
              </div>
              <div className="lane-item">
                <span className="lane-num">03</span>
                <div>
                  <strong>Helius On-Chain Authorities</strong>
                  <p>Checks Mint Authority, Freeze Authority, Token-2022 permanent delegates, and top-10 concentration.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="api-snippet-box">
            <div className="api-snippet-head">
              <span>Public Signal API · 30 req/min</span>
              <button
                type="button"
                className="mini-btn"
                onClick={async () => {
                  if (await copyTextSafe(SAMPLE_CURL)) onMarkCopied('curl');
                }}
              >
                {copiedKey === 'curl' ? 'Copied ✓' : 'Copy cURL'}
              </button>
            </div>
            <code>GET /api/signal/:mint</code>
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

            <div className="score-badge" title="Trust score based on CoinGecko & Helius evidence">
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
          <div className="data-attribution-strip">
            <div className="data-attribution-marks">
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" aria-label="CoinGecko API">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/coingecko-dark.png" alt="CoinGecko" height={20} />
              </a>
              <span className="attr-sep" aria-hidden="true">×</span>
              <span className="solana-inline-mark">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/solana-mark.png" alt="" width={14} height={14} />
                <span>Helius Solana RPC</span>
              </span>
            </div>
            <p className="data-attribution">
              Market and holder data by{' '}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
                CoinGecko
              </a>
              ; on-chain evidence by Helius.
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
              <span>
                Top-10 Holders{' '}
                {typeof result?.onChain?.top10Share === 'number'
                  ? `(${(result.onChain.top10Share * 100).toFixed(1)}% of supply)`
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
                <strong className="holders-unavailable">Holder data unavailable</strong>
              )}
            </div>
            <div className="onchain-pill-box">
              <span>Decimals</span>
              <strong>{typeof result?.decimals === 'number' ? String(result.decimals) : '—'}</strong>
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
