'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DOC_GROUPS, DOC_SECTIONS } from '../../lib/docs-content';
import { copyTextSafe } from '../../lib/format';
import './docs.css';

export function DocsShell() {
  const [activeId, setActiveId] = useState(DOC_SECTIONS[0].id);
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (hash && DOC_SECTIONS.some((s) => s.id === hash)) {
        setActiveId(hash);
      } else {
        setActiveId(DOC_SECTIONS[0].id);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  const currentIdx = Math.max(0, DOC_SECTIONS.findIndex((s) => s.id === activeId));
  const section = DOC_SECTIONS[currentIdx] ?? DOC_SECTIONS[0];
  const prev = currentIdx > 0 ? DOC_SECTIONS[currentIdx - 1] : null;
  const next = currentIdx < DOC_SECTIONS.length - 1 ? DOC_SECTIONS[currentIdx + 1] : null;

  const selectSection = (id: string) => {
    if (id !== activeId) {
      window.history.pushState(null, '', `#${id}`);
    }
    setActiveId(id);
    window.requestAnimationFrame(() => {
      if (window.innerWidth <= 900) {
        articleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  return (
    <div className="docs-shell">
      <aside className="docs-sidebar">
        <nav aria-label="docs">
          {DOC_GROUPS.map((group) => {
            const items = DOC_SECTIONS.filter((item) => item.group === group);
            if (items.length === 0) return null;
            return (
              <div className="docs-group" key={group}>
                {group !== 'OVERVIEW' && <p className="docs-group-title">{group}</p>}
                <div className="docs-nav-list">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`docs-nav-btn ${section.id === item.id ? 'is-active' : ''}`}
                      onClick={() => selectSection(item.id)}
                      aria-current={section.id === item.id ? 'page' : undefined}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>

      <article ref={articleRef} className="docs-article">
        {section.id === 'what-is-handshake' && (
          <div className="docs-hero-banner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/hero-sentinel.jpg" alt="" />
            <div className="docs-hero-fade" />
          </div>
        )}

        <div className="docs-kicker-row">
          <p className="docs-kicker">{section.kicker}</p>
          <a
            className="docs-raw-link"
            href="https://github.com/sieralabs/handshake/blob/main/README.md"
            target="_blank"
            rel="noreferrer noopener"
          >
            README.md ↗
          </a>
        </div>

        <h1>{section.title}</h1>
        <p className="docs-lead">{section.lead}</p>

        {section.paragraphs?.map((para) => (
          <p key={para}>{para}</p>
        ))}

        {section.bullets && (
          <ul className="docs-bullets">
            {section.bullets.map((bullet) => (
              <li key={bullet.bold}>
                <strong>{bullet.bold}</strong> — {bullet.text}
              </li>
            ))}
          </ul>
        )}

        {section.table && (
          <div className="docs-table-wrap">
            <table className="docs-table">
              <thead>
                <tr>
                  {section.table.headers.map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.table.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, idx) => (
                      <td key={`${row[0]}-${idx}`}>{idx === 0 ? <strong>{cell}</strong> : cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {section.codeBlocks?.map((block) => (
          <div className="docs-code-card" key={block.label}>
            <div className="docs-code-head">
              <span>{block.label}</span>
              <button
                type="button"
                className="mini-btn"
                onClick={async () => {
                  if (await copyTextSafe(block.code)) {
                    setCopiedBlock(block.label);
                    window.setTimeout(() => setCopiedBlock((curr) => (curr === block.label ? null : curr)), 1800);
                  }
                }}
              >
                {copiedBlock === block.label ? 'Copied ✓' : 'Copy'}
              </button>
            </div>
            <pre>
              <code>{block.code}</code>
            </pre>
          </div>
        ))}

        {section.links && section.links.length > 0 && (
          <div className="docs-links-block">
            <h2>Where to go next</h2>
            <div className="docs-links-row">
              {section.links.map((link) =>
                link.href.startsWith('/api/') ? (
                  <a key={link.href} href={link.href} className="ghost-pill-btn">
                    {link.label} →
                  </a>
                ) : (
                  <Link key={link.href} href={link.href} className="ghost-pill-btn">
                    {link.label} →
                  </Link>
                )
              )}
            </div>
          </div>
        )}

        <div className="docs-pager" aria-label="Docs pagination">
          {prev ? (
            <button type="button" className="docs-pager-btn prev" onClick={() => selectSection(prev.id)}>
              <span>← PREVIOUS</span>
              <strong>{prev.title}</strong>
            </button>
          ) : (
            <span />
          )}

          {next && (
            <button type="button" className="docs-pager-btn next" onClick={() => selectSection(next.id)}>
              <span>NEXT →</span>
              <strong>{next.title}</strong>
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
