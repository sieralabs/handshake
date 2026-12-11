'use client';

import { useState } from 'react';
import './explorer.css';
import { WATCHLIST_TOKENS, type WatchlistToken } from '../../lib/handshake-content';
import { shorten } from '../../lib/format';

function TokenAvatar({ item }: { item: WatchlistToken }) {
  return (
    <span className={`watch-avatar avatar-${item.category}`}>
      {item.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.logoUrl} alt="" className="watch-avatar-img" />
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l8 4v5c0 5-3.4 8.7-8 9.9-4.6-1.2-8-4.9-8-9.9V7l8-4z" />
          <path d="M12 8v4m0 4h.01" />
        </svg>
      )}
    </span>
  );
}

interface MarketExplorerSectionProps {
  onInspectMint: (mint: string) => void;
}

type FilterKey = 'all' | 'genuine' | 'caution' | 'lookalike';
type ViewMode = 'list' | 'cards';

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
          signal benchmarks
          <span className="explorer-underline" aria-hidden="true" />
        </h2>
        <span className="explorer-subnote">canonical, issuer-guarded &amp; known copycat traps — click any row to inspect live</span>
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
                      <TokenAvatar item={item} />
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
          {items.map((item) => (
            <article key={item.mint} className="watch-card">
              <div className="watch-card-top">
                <div className="watch-asset-cell">
                  <TokenAvatar item={item} />
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      ${item.symbol} · {shorten(item.mint)}
                    </small>
                  </div>
                </div>
                <span className={`verdict-chip chip-${item.category}`}>{item.badge}</span>
              </div>

              <p className="watch-card-desc">{item.ruleSummary}</p>

              <div className="watch-card-stats">
                <div>
                  <span>VERDICT</span>
                  <strong className={`metric-${item.category}`}>{item.verdictLabel}</strong>
                </div>
                <div>
                  <span>RULE SCORE</span>
                  <strong>{item.expectedScore !== null ? `${item.expectedScore} / 100` : 'Fail-closed'}</strong>
                </div>
              </div>

              <div className="watch-card-foot">
                <span className="watch-auth-label">{item.authorities}</span>
                <button type="button" className="ember-btn row-inspect-btn" onClick={() => inspectAndScroll(item.mint)}>
                  run live check ›
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
