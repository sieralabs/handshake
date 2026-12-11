'use client';

import { useEffect, useRef, useState } from 'react';
import { WATCHLIST_TOKENS } from '../../lib/handshake-content';
import { copyTextSafe, isValidMintFormat, shorten } from '../../lib/format';

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
  onInspectMint: (mint: string) => void;
}

export function HowItWorksModal({ open, onClose, onInspectMint }: HowItWorksModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      if (!dialog.open) dialog.showModal();
      closeBtnRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
      returnFocusRef.current?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog how-modal"
      aria-labelledby="how-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {open && (
        <div className="modal-inner">
        <div className="how-modal-head">
          <div>
            <h2 id="how-modal-title">how handshake works</h2>
            <p>inspect, verify bytes, or wire metered pre-sign trust from your own wallet.</p>
          </div>
          <button ref={closeBtnRef} type="button" className="modal-close-btn" aria-label="Close modal" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="how-cards-grid">
          <article className="how-card">
            <div className="how-art-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/how-inspect.jpg" alt="Automated token mint inspection" />
            </div>
            <h3>inspect any mint</h3>
            <p>
              cross-check canonical solana mints across coingecko market telemetry and solana on-chain authorities.
            </p>
            <a
              href="#check"
              className="ghost-pill-btn"
              onClick={() => {
                onClose();
                onInspectMint('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
              }}
            >
              try live inspect →
            </a>
          </article>

          <article className="how-card">
            <div className="how-art-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/how-guard.jpg" alt="Precision pre-sign byte verification vault" />
            </div>
            <h3>verify before you sign</h3>
            <p>
              safe-send mode checks compiled transfer message bytes, permanent delegates, and scaled ui extensions live.
            </p>
            <a href="/architecture" className="ghost-pill-btn" onClick={onClose}>
              view architecture →
            </a>
          </article>

          <article className="how-card">
            <div className="how-art-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/how-api.jpg" alt="Dual-core telemetry switchboard" />
            </div>
            <h3>embed api or billing</h3>
            <p>
              sign in passwordlessly with ed25519 siws on /dashboard to issue explorer keys or activate pro with usdc.
            </p>
            <a href="/dashboard" className="ghost-pill-btn" onClick={onClose}>
              open dashboard →
            </a>
          </article>
        </div>
      </div>
      )}
    </dialog>
  );
}

interface SearchMintModalProps {
  open: boolean;
  onClose: () => void;
  onSelectMint: (mint: string) => void;
}

export function SearchMintModal({ open, onClose, onSelectMint }: SearchMintModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const rawTrimmed = query.trim();
  const trimmed = rawTrimmed.toLowerCase();
  const matches = WATCHLIST_TOKENS.filter(
    (t) =>
      !trimmed ||
      t.symbol.toLowerCase().includes(trimmed) ||
      t.name.toLowerCase().includes(trimmed) ||
      t.mint.toLowerCase().includes(trimmed)
  );
  const looksLikeMint = rawTrimmed.length > 0 && isValidMintFormat(rawTrimmed);
  const base58Candidate = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(rawTrimmed);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setSelectedIndex(0);
      if (!dialog.open) dialog.showModal();
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    } else if (dialog.open) {
      dialog.close();
      returnFocusRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open || looksLikeMint || matches.length === 0) return;
    rowRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, looksLikeMint, matches.length, selectedIndex]);

  const choose = (mint: string) => {
    onSelectMint(mint);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog search-modal"
      aria-label="Search tokens and mints"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' && matches.length > 0 && e.target === inputRef.current) {
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % matches.length);
        } else if (e.key === 'ArrowUp' && matches.length > 0 && e.target === inputRef.current) {
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + matches.length) % matches.length);
        } else if (e.key === 'Enter' && e.target === inputRef.current) {
          e.preventDefault();
          if (looksLikeMint) choose(rawTrimmed);
          else if (matches[selectedIndex]) choose(matches[selectedIndex].mint);
        }
      }}
    >
      {open && (
        <div className="modal-inner">
        <div className="search-input-shell">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="search tokens or paste a canonical solana mint"
            aria-label="Search tokens or paste a mint address"
            spellCheck="false"
            autoComplete="off"
          />
          <button
            type="button"
            className="mini-btn"
            onClick={async () => {
              try {
                const clip = await navigator.clipboard.readText();
                if (clip) setQuery(clip.trim());
              } catch {
                // Keep manual typing if clipboard permission unavailable.
              }
            }}
          >
            paste
          </button>
          <button type="button" className="modal-close-btn small" aria-label="Close search" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="search-results-list">
          {looksLikeMint && (
            <button type="button" className="search-row is-active" onClick={() => choose(rawTrimmed)}>
              <div>
                <strong>Inspect pasted mint</strong>
                <small>{rawTrimmed}</small>
              </div>
              <span className="ember-tag">inspect →</span>
            </button>
          )}

          {matches.map((item, idx) => (
            <button
              key={item.mint}
              ref={(el) => {
                rowRefs.current[idx] = el;
              }}
              type="button"
              className={`search-row ${idx === selectedIndex && !looksLikeMint ? 'is-active' : ''}`}
              onClick={() => choose(item.mint)}
            >
              <div>
                <strong>
                  {item.name} <span>${item.symbol}</span>
                </strong>
                <small>
                  {shorten(item.mint)} · {item.authorities}
                </small>
              </div>
              <span className={`verdict-chip chip-${item.category}`}>{item.verdictLabel}</span>
            </button>
          ))}

          {!looksLikeMint && matches.length === 0 && (
            <div className="search-empty">
              <p>
                {base58Candidate
                  ? 'malformed or non-canonical solana mint address. check the address and retry.'
                  : 'no matching preset. paste a canonical 32-44 char base58 mint address to run a live lookup.'}
              </p>
              <button
                type="button"
                className="mini-btn"
                onClick={() => copyTextSafe('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')}
              >
                copy sample bonk mint
              </button>
            </div>
          )}
        </div>

        <div className="search-hints-bar">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> move
          </span>
          <span>
            <kbd>↵</kbd> inspect
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </div>
      </div>
      )}
    </dialog>
  );
}
