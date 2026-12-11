'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PITCH_DECK_META, PITCH_SLIDES, type PitchSlide } from '../../lib/pitch-deck-content';
import { copyTextSafe } from '../../lib/format';
import './pitch.css';

function renderSlideBody(
  slide: PitchSlide,
  copiedCurl: boolean,
  onCopyCurl: (cmd: string) => void
) {
  switch (slide.layout) {
    case 'cover':
      return (
        <div className="slide-cover-grid">
          <div className="slide-cover-copy">
            <div className="slide-pill-row">
              {slide.badges.map((badge) => (
                <span key={badge} className="slide-meta-pill">
                  {badge}
                </span>
              ))}
            </div>
            <div className="slide-action-row">
              {slide.ctaLinks.map((cta) => (
                <Link key={cta.href} href={cta.href} className={cta.primary ? 'ember-btn' : 'ghost-pill-btn'}>
                  {cta.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="cover-score-card" aria-label="Sample calibrated Genuine signal preview">
            <div className="cover-score-top">
              <div>
                <span className="cover-token-kicker">VERIFIED SIGNAL SAMPLE</span>
                <h3>
                  {slide.highlightScore.tokenName} <small>{slide.highlightScore.symbol}</small>
                </h3>
                <code>{slide.highlightScore.mintShort}</code>
              </div>
              <div className="cover-score-ring">
                <strong>{slide.highlightScore.score}</strong>
                <span>/ 100</span>
              </div>
            </div>
            <p className="cover-verdict-badge">● {slide.highlightScore.verdict}</p>
            <ul className="cover-check-list">
              {slide.highlightScore.checks.map((item) => (
                <li key={item}>
                  <span aria-hidden="true">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );

    case 'cards-3':
      return (
        <div className="slide-stack">
          <div className="slide-cards-3">
            {slide.cards.map((card) => (
              <article key={card.title} className={`slide-card tone-${card.tone ?? 'neutral'}`}>
                {card.kicker && <span className="slide-card-kicker">{card.kicker}</span>}
                <h3>{card.title}</h3>
                <p>{card.body}</p>
                {card.code && <code>{card.code}</code>}
              </article>
            ))}
          </div>
          {slide.callout && (
            <div className={`slide-callout tone-${slide.callout.tone ?? 'ember'}`}>
              <strong>{slide.callout.label}</strong>
              <span>{slide.callout.text}</span>
            </div>
          )}
        </div>
      );

    case 'scoring':
      return (
        <div className="slide-scoring-grid">
          <div className="slide-weights-col">
            <div className="weights-head">
              <span>SIGNAL / CHECK</span>
              <span>WEIGHT</span>
              <span>OUTCOME</span>
            </div>
            {slide.weights.map((row) => (
              <div key={row.label} className={`weight-row tone-${row.tone}`}>
                <span className="weight-label">{row.label}</span>
                <strong className="weight-pts">{row.points}</strong>
                <span className="weight-out">{row.outcome}</span>
              </div>
            ))}
            <p className="slide-formula-note">{slide.formulaNote}</p>
          </div>

          <div className="slide-benchmarks-col" aria-label="Live calibrated token benchmarks">
            <span className="slide-sub-kicker">LIVE CALIBRATED BENCHMARKS</span>
            <div className="benchmark-mini-list">
              {slide.benchmarks.map((item) => (
                <div key={item.symbol} className={`benchmark-mini-card tone-${item.tone}`}>
                  <div className="benchmark-mini-head">
                    <strong>
                      {item.symbol} <small>{item.name}</small>
                    </strong>
                    <span className={`verdict-chip tone-${item.tone}`}>{item.scoreLabel}</span>
                  </div>
                  <div className="benchmark-mini-sub">
                    <code>{item.mintShort}</code>
                    <span>{item.verdict} · {item.note}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'grid-2x2':
      return (
        <div className="slide-stack">
          <div className="slide-grid-2x2">
            {slide.cards.map((card) => (
              <article key={card.title} className={`slide-card tone-${card.tone ?? 'neutral'}`}>
                {card.kicker && <span className="slide-card-kicker">{card.kicker}</span>}
                <h3>{card.title}</h3>
                <p>{card.body}</p>
                {card.code && <code>{card.code}</code>}
              </article>
            ))}
          </div>
          <div className="slide-bounds-row">
            {slide.bounds.map((stat) => (
              <div key={stat.label} className={`bound-pill tone-${stat.tone ?? 'neutral'}`}>
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
              </div>
            ))}
          </div>
        </div>
      );

    case 'api-terminal':
      return (
        <div className="slide-api-grid">
          <div className="slide-api-steps">
            {slide.steps.map((step) => (
              <article key={step.title} className="slide-step-card">
                {step.kicker && <span className="slide-card-kicker">{step.kicker}</span>}
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                {step.code && <code>{step.code}</code>}
              </article>
            ))}
          </div>

          <div className="slide-terminal-box" aria-label="Live Signal API curl and response">
            <div className="terminal-top">
              <span className="terminal-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="terminal-title">GET /api/signal/:mint · live telemetry</span>
              <button
                type="button"
                className="terminal-copy-btn"
                onClick={() => onCopyCurl(slide.curlCommand)}
              >
                {copiedCurl ? 'Copied ✓' : 'Copy curl'}
              </button>
            </div>
            <pre className="terminal-cmd">
              <code>$ {slide.curlCommand}</code>
            </pre>
            <pre className="terminal-json">
              <code>{slide.sampleJson}</code>
            </pre>
          </div>
        </div>
      );

    case 'pricing-settlement':
      return (
        <div className="slide-stack">
          <div className="slide-cards-3">
            {slide.tiers.map((tier) => (
              <article key={tier.name} className={`slide-tier-card ${tier.featured ? 'is-featured' : ''}`}>
                <div className="tier-head">
                  <span className="slide-card-kicker">{tier.featured ? 'MOST POPULAR · 14D TRIAL' : 'API TIER'}</span>
                  <h3>{tier.name}</h3>
                  <strong className="tier-price">{tier.price}</strong>
                </div>
                <div className="tier-metrics">
                  <span>{tier.rpm}</span>
                  <span>{tier.quota}</span>
                </div>
                <p>{tier.note}</p>
              </article>
            ))}
          </div>

          <div className="settlement-box">
            <span className="slide-card-kicker">MAINNET SPL USDC CHECKOUT VERIFICATION</span>
            <div className="settlement-steps">
              {slide.settlementSteps.map((step) => (
                <p key={step}>{step}</p>
              ))}
            </div>
          </div>
        </div>
      );

    case 'moat-proof':
      return (
        <div className="slide-stack">
          <div className="moat-table-wrap" tabIndex={0} role="region" aria-label="Competitive differentiation matrix">
            <table className="moat-table">
              <thead>
                <tr>
                  <th>Capability</th>
                  <th>DEX Screeners</th>
                  <th>Wallet Confirm UI</th>
                  <th>Handshake (SIERA Labs)</th>
                </tr>
              </thead>
              <tbody>
                {slide.rows.map((row) => (
                  <tr key={row.capability}>
                    <td>
                      <strong>{row.capability}</strong>
                    </td>
                    <td>{row.trackers}</td>
                    <td>{row.wallets}</td>
                    <td className="moat-win">{row.handshake}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="slide-bounds-row">
            {slide.proofMetrics.map((metric) => (
              <div key={metric.label} className={`bound-pill tone-${metric.tone ?? 'neutral'}`}>
                <span>{metric.label}</span>
                <strong>{metric.value}</strong>
              </div>
            ))}
          </div>
        </div>
      );

    case 'roadmap-cta':
      return (
        <div className="slide-stack">
          <div className="roadmap-columns">
            <div className="roadmap-group">
              <span className="slide-sub-kicker">VERIFIED IN PRODUCTION TODAY</span>
              <div className="roadmap-cards">
                {slide.shipped.map((item) => (
                  <article key={item.title} className="slide-card tone-sage">
                    {item.kicker && <span className="slide-card-kicker">{item.kicker}</span>}
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            </div>

            <div className="roadmap-group">
              <span className="slide-sub-kicker">ECOSYSTEM EXPANSION</span>
              <div className="roadmap-cards">
                {slide.nextUp.map((item) => (
                  <article key={item.title} className="slide-card tone-ember">
                    {item.kicker && <span className="slide-card-kicker">{item.kicker}</span>}
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>

          <div className="roadmap-actions-bar">
            {slide.actions.map((action) =>
              action.external ? (
                <a
                  key={action.href}
                  href={action.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ghost-pill-btn"
                >
                  {action.label}
                </a>
              ) : (
                <Link key={action.href} href={action.href} className={action.primary ? 'ember-btn' : 'ghost-pill-btn'}>
                  {action.label}
                </Link>
              )
            )}
          </div>
        </div>
      );
  }
}

export function PitchDeckClient() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'stage' | 'all'>('stage');
  const [showNotes, setShowNotes] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const total = PITCH_SLIDES.length;
  const activeSlide = PITCH_SLIDES[activeIndex] ?? PITCH_SLIDES[0];

  const goTo = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(total - 1, nextIndex));
      setActiveIndex(clamped);
      const slide = PITCH_SLIDES[clamped];
      if (slide && typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${slide.id}`);
      }
    },
    [total]
  );

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (!hash) return;
      const idx = PITCH_SLIDES.findIndex((slide) => slide.id === hash || slide.number === hash);
      if (idx >= 0) setActiveIndex(idx);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        if (viewMode === 'stage') {
          event.preventDefault();
          goTo(activeIndex + 1);
        }
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        if (viewMode === 'stage') {
          event.preventDefault();
          goTo(activeIndex - 1);
        }
      } else if (event.key === 'Home') {
        event.preventDefault();
        goTo(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        goTo(total - 1);
      } else if (event.key.toLowerCase() === 'g') {
        event.preventDefault();
        setViewMode((prev) => (prev === 'stage' ? 'all' : 'stage'));
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        setShowNotes((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, goTo, total, viewMode]);

  const handleCopyCurl = async (cmd: string) => {
    const ok = await copyTextSafe(cmd);
    if (ok) {
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1800);
    }
  };

  const renderSlideFrame = (slide: PitchSlide, index: number, isActiveStage: boolean) => (
    <section
      key={slide.id}
      id={slide.id}
      className={`slide-frame ${isActiveStage ? 'is-stage-active' : ''}`}
      aria-label={`Slide ${slide.number}: ${slide.title}`}
    >
      {viewMode === 'stage' && (
        <>
          <button
            type="button"
            className="slide-edge-arrow is-prev no-print"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            aria-label="Previous slide"
          >
            ‹
          </button>
          <button
            type="button"
            className="slide-edge-arrow is-next no-print"
            onClick={() => goTo(index + 1)}
            disabled={index === total - 1}
            aria-label="Next slide"
          >
            ›
          </button>
        </>
      )}

      <header className="slide-frame-head">
        <div className="slide-title-group">
          <p className="slide-kicker">{slide.kicker}</p>
          {index === 0 ? <h1 className="slide-heading">{slide.title}</h1> : <h2 className="slide-heading">{slide.title}</h2>}
          <p className="slide-subtitle">{slide.subtitle}</p>
        </div>
        <div className="slide-counter-badge">
          <span>SLIDE</span>
          <strong>
            {slide.number} / {String(total).padStart(2, '0')}
          </strong>
        </div>
      </header>

      <div className="slide-body">{renderSlideBody(slide, copiedCurl, handleCopyCurl)}</div>

      <footer className="slide-frame-foot">
        <span className="slide-foot-meta">
          {PITCH_DECK_META.product} · {PITCH_DECK_META.track}
        </span>

        {viewMode === 'stage' && (
          <div className="slide-inline-nav no-print">
            <button
              type="button"
              className="slide-inline-btn"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
            >
              ← Prev
            </button>
            <div className="slide-inline-progress" aria-hidden="true">
              <div
                className="slide-inline-progress-fill"
                style={{ width: `${Math.round(((index + 1) / total) * 100)}%` }}
              />
            </div>
            <span className="slide-inline-count">
              {slide.number}/{String(total).padStart(2, '0')}
            </span>
            <button
              type="button"
              className="slide-inline-btn is-next"
              onClick={() => goTo(index + 1)}
              disabled={index === total - 1}
            >
              Next Slide →
            </button>
          </div>
        )}
      </footer>
    </section>
  );

  return (
    <div className="pitch-shell">
      <div className="deck-toolbar no-print">
        <div className="deck-toolbar-left">
          <span className="hero-kicker deck-kicker">
            <span className="eyebrow-dot" />
            PITCH DECK · 10 SLIDES
          </span>
          <span className="deck-score-pill">GENUINE SIGNAL BENCHMARK · 100/100</span>
        </div>

        <div className="deck-toolbar-actions">
          <div className="deck-mode-group" role="group" aria-label="Deck view mode">
            <button
              type="button"
              className={`deck-mode-btn ${viewMode === 'stage' ? 'is-active' : ''}`}
              onClick={() => setViewMode('stage')}
            >
              Stage ({activeSlide.number}/{total})
            </button>
            <button
              type="button"
              className={`deck-mode-btn ${viewMode === 'all' ? 'is-active' : ''}`}
              onClick={() => setViewMode('all')}
            >
              All 10 Slides
            </button>
          </div>

          <button
            type="button"
            className={`deck-tool-btn ${showNotes ? 'is-active' : ''}`}
            onClick={() => setShowNotes((prev) => !prev)}
            aria-pressed={showNotes}
          >
            {showNotes ? 'Hide Notes' : 'Speaker Notes'}
          </button>

          <button type="button" className="ember-btn deck-print-btn" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
      </div>

      {viewMode === 'stage' && (
        <nav className="deck-slide-pills no-print" aria-label="Pitch deck slide index">
          {PITCH_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              className={`deck-slide-pill ${idx === activeIndex ? 'is-active' : ''}`}
              onClick={() => goTo(idx)}
              aria-current={idx === activeIndex ? 'step' : undefined}
            >
              <span>{slide.number}</span>
              <strong>{slide.navLabel}</strong>
            </button>
          ))}
        </nav>
      )}

      <div className={viewMode === 'all' ? 'deck-all-slides' : 'deck-stage-list'}>
        {PITCH_SLIDES.map((slide, idx) => renderSlideFrame(slide, idx, idx === activeIndex))}
      </div>

      {viewMode === 'stage' && showNotes && (
        <aside className="deck-notes-drawer no-print" aria-label="Speaker notes">
          <span className="slide-card-kicker">SPEAKER NOTES · SLIDE {activeSlide.number}</span>
          <p>{activeSlide.speakerNote}</p>
        </aside>
      )}
    </div>
  );
}
