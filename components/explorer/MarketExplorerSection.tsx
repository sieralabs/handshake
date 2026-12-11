'use client';

import { useState } from 'react';
import './explorer.css';
import { WATCHLIST_TOKENS, type WatchlistToken } from '../../lib/handshake-content';
import { shorten } from '../../lib/format';

interface MarketExplorerSectionProps {
  onInspectMint: (mint: string) => void;
}

type FilterKey = 'all' | 'genuine' | 'caution' | 'lookalike';
type ViewMode = 'list' | 'cards';

function buildWavePoints(values: number[]): string {
  if (values.length === 0) return '0,24 220,24';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  return values
    .map((val, idx) => {
      const x = (idx / Math.max(1, values.length - 1)) * 220;
      const y = 36 - ((val - min) / span) * 26;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function strokeForCategory(cat: WatchlistToken['category']): string {
  if (cat === 'genuine') return '#8fbf8f';
  if (cat === 'lookalike') return '#d97a6c';
  return '#ffb366';
}

export function MarketExplorerSection({ onInspectMint }: MarketExplorerSectionProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [view, setView] = useState<ViewMode>('cards');

  const items = WATCHLIST_TOKENS.filter((token) => filter === 'all' || token.category === filter);

  const inspectAndScroll = (mint: string) => {
    onInspectMint(mint);
    document.getElementById('check')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="explorer-section" id="markets" aria-labelledby="explorer-heading">
      <div className="explorer-tabs-bar">
        <h2 id="explorer-heading" className="explorer-tab-title">
          signal watchlist
          <span className="explorer-underline" aria-hidden="true" />
        </h2>
        <span className="explorer-subnote">click any canonical or flagged mint to run a live lookup</span>
      </div>

      <div className="explorer-toolbar">
        <div className="filter-pill-group" role="group" aria-label="Filter watched mints">
          {(
            [
              ['all', 'all signals'],
              ['genuine', 'genuine'],
              ['caution', 'caution'],
              ['lookalike', 'lookalikes']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`filter-pill ${filter === key ? 'is-active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="view-switch-group" role="group" aria-label="View layout">
          <button
            type="button"
            className={`view-pill ${view === 'list' ? 'is-active' : ''}`}
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <circle cx="4" cy="6" r="1" />
              <circle cx="4" cy="12" r="1" />
              <circle cx="4" cy="18" r="1" />
            </svg>
            <span>list</span>
          </button>
          <button
            type="button"
            className={`view-pill ${view === 'cards' ? 'is-active' : ''}`}
            onClick={() => setView('cards')}
            aria-pressed={view === 'cards'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <span>cards</span>
          </button>
        </div>
      </div>

      {view === 'list' ? (
        <div className="watch-table-wrap">
          <table className="watch-table" aria-label="Token trust watchlist">
            <thead>
              <tr>
                <th>ASSET</th>
                <th className="hide-mobile">AUTHORITIES</th>
                <th className="hide-mobile">VERDICT</th>
                <th className="hide-mobile">RULE</th>
                <th className="align-right">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.mint}>
                  <td>
                    <div className="watch-asset-cell">
                      <span className={`watch-avatar avatar-${item.category}`}>{item.symbol.slice(0, 3)}</span>
                      <div>
                        <div className="watch-name-row">
                          <strong>{item.name}</strong>
                          <span className={`verdict-chip chip-${item.category}`}>{item.badge}</span>
                        </div>
                        <small>
                          ${item.symbol} · {shorten(item.mint)}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td className="hide-mobile">{item.authorities}</td>
                  <td className="hide-mobile">
                    <span className={`metric-${item.category} font-strong`}>{item.verdictLabel}</span>
                  </td>
                  <td className="hide-mobile">{item.expectedScore !== null ? `${item.expectedScore} / 100` : 'Unknown'}</td>
                  <td className="align-right">
                    <button type="button" className="ember-btn row-inspect-btn" onClick={() => inspectAndScroll(item.mint)}>
                      inspect ›
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="watch-cards-grid">
          {items.map((item) => {
            const pts = buildWavePoints(item.trend);
            const color = strokeForCategory(item.category);
            return (
              <article key={item.mint} className="watch-card">
                <div className="watch-card-top">
                  <div className="watch-asset-cell">
                    <span className={`watch-avatar avatar-${item.category}`}>{item.symbol.slice(0, 3)}</span>
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        ${item.symbol} · {shorten(item.mint)}
                      </small>
                    </div>
                  </div>
                  <span className={`verdict-chip chip-${item.category}`}>{item.badge}</span>
                </div>

                <div className="watch-spark-wrap" aria-hidden="true">
                  <svg viewBox="0 0 220 44" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id={`grad-${item.symbol}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.24" />
                        <stop offset="100%" stopColor={color} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polygon points={`0,44 ${pts} 220,44`} fill={`url(#grad-${item.symbol})`} />
                    <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>

                <p className="watch-card-desc">{item.ruleSummary}</p>

                <div className="watch-card-stats">
                  <div>
                    <span>VERDICT</span>
                    <strong className={`metric-${item.category}`}>{item.verdictLabel}</strong>
                  </div>
                  <div>
                    <span>SCORE</span>
                    <strong>{item.expectedScore !== null ? `${item.expectedScore} / 100` : 'Fail-closed'}</strong>
                  </div>
                </div>

                <div className="watch-card-foot">
                  <span className="watch-auth-label">{item.authorities}</span>
                  <button type="button" className="ember-btn row-inspect-btn" onClick={() => inspectAndScroll(item.mint)}>
                    inspect ›
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
