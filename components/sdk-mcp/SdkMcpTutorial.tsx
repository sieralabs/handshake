'use client';

import { useState } from 'react';
import Link from 'next/link';
import { copyTextSafe } from '../../lib/format';
import '../docs/docs.css';
import './sdk-mcp.css';

const NPM_INSTALL = 'npm install @sieralabshandshake/sdk';

const INSTALL_COMMANDS = [
  'git clone https://github.com/sieralabs/handshake.git',
  'cd handshake',
  'npm install',
  'npm run build:packages'
].join('\n');

const QUICKSTART = [
  'import { HandshakeClient } from "@sieralabshandshake/sdk";',
  '',
  'const client = new HandshakeClient();',
  '',
  'const health = await client.health();',
  'console.log(`${health.service}: ${health.status}`);',
  '',
  'const signal = await client.signal("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");',
  'console.log(`${signal.mint}: ${signal.status}, score ${signal.score}`);'
].join('\n');

const MCP_RUN = 'npx -y @sieralabshandshake/mcp';

const MCP_CONFIG = [
  '{',
  '  "mcpServers": {',
  '    "handshake": {',
  '      "command": "npx",',
  '      "args": ["-y", "@sieralabshandshake/mcp"],',
  '      "env": {',
  '        "HANDSHAKE_BASE_URL": "https://handshake.sieralabs.com"',
  '      }',
  '    }',
  '  }',
  '}'
].join('\n');

function CodeBlock({
  label,
  code,
  copied,
  onCopy
}: {
  label: string;
  code: string;
  copied: boolean;
  onCopy: (label: string, code: string) => void;
}) {
  return (
    <div className="docs-code-card">
      <div className="docs-code-head">
        <span>{label}</span>
        <button type="button" className="mini-btn" onClick={() => onCopy(label, code)}>
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function SdkMcpTutorial() {
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  const copyBlock = async (label: string, code: string) => {
    if (await copyTextSafe(code)) {
      setCopiedBlock(label);
      window.setTimeout(() => setCopiedBlock((current) => (current === label ? null : current)), 1800);
    }
  };

  return (
    <div className="sdk-mcp-shell">
      <article className="docs-article sdk-mcp-article">
        <div className="docs-kicker-row">
          <p className="docs-kicker">DEVELOPER TUTORIAL · SDK + MCP</p>
          <a
            className="docs-raw-link"
            href="https://github.com/sieralabs/handshake/tree/main/sdk"
            target="_blank"
            rel="noreferrer noopener"
          >
            SDK source ↗
          </a>
        </div>

        <h1>sdk + mcp tutorial</h1>
        <p className="docs-lead">
          Install the typed TypeScript client, verify a live Solana mint, and expose the same public API to any MCP
          client through the stdio server. These examples wrap only the verified public endpoints:{' '}
          <code>GET /api/health</code> and <code>GET /api/signal/:mint</code>.
        </p>

        <div className="sdk-fact-grid" aria-label="SDK and MCP summary">
          <div className="sdk-fact-cell">
            <span>PUBLIC ENDPOINTS</span>
            <strong>2</strong>
            <small>health + canonical mint signal</small>
          </div>
          <div className="sdk-fact-cell">
            <span>MCP TOOLS</span>
            <strong>2</strong>
            <small>handshake_health + handshake_signal</small>
          </div>
          <div className="sdk-fact-cell">
            <span>DEFAULT NETWORK</span>
            <strong>Live</strong>
            <small>handshake.sieralabs.com</small>
          </div>
        </div>

        <section className="sdk-section" id="install" aria-labelledby="install-title">
          <p className="docs-kicker">STEP 01 · INSTALL</p>
          <h2 id="install-title">Install the SDK from npm or build from source.</h2>
          <p>
            Install <code>@sieralabshandshake/sdk</code> directly from npm, or build both workspace packages (
            <code>@sieralabshandshake/sdk</code> and <code>@sieralabshandshake/mcp</code>) from a local checkout of this
            repository.
          </p>
          <CodeBlock
            label="Terminal · install published SDK"
            code={NPM_INSTALL}
            copied={copiedBlock === 'Terminal · install published SDK'}
            onCopy={copyBlock}
          />
          <CodeBlock
            label="Terminal · install and build from source"
            code={INSTALL_COMMANDS}
            copied={copiedBlock === 'Terminal · install and build from source'}
            onCopy={copyBlock}
          />
        </section>

        <section className="sdk-section" id="quickstart" aria-labelledby="quickstart-title">
          <p className="docs-kicker">STEP 02 · QUICKSTART</p>
          <h2 id="quickstart-title">Verify a live canonical mint.</h2>
          <p>
            Save this as <code>quickstart.mjs</code> in the repository root after the build, then run{' '}
            <code>node quickstart.mjs</code>. It uses the actual SDK methods <code>health()</code> and{' '}
            <code>signal()</code> against the live public API by default.
          </p>
          <CodeBlock
            label="quickstart.mjs · live API example"
            code={QUICKSTART}
            copied={copiedBlock === 'quickstart.mjs · live API example'}
            onCopy={copyBlock}
          />
          <p className="sdk-note">
            Pass <code>new HandshakeClient({'{ apiKey: "hs_live_YOUR_KEY" }'})</code> only if you have a metered key;
            do not commit real keys.
          </p>
        </section>

        <section className="sdk-section" id="mcp" aria-labelledby="mcp-title">
          <p className="docs-kicker">STEP 03 · MCP SERVER</p>
          <h2 id="mcp-title">Run the stdio server and connect your client.</h2>
          <p>
            Run the published <code>@sieralabshandshake/mcp</code> stdio server via <code>npx</code> (or start{' '}
            <code>node mcp/dist/index.js</code> after building from source). It stays attached to stdio for your MCP
            client.
          </p>
          <CodeBlock
            label="Terminal · run published MCP server"
            code={MCP_RUN}
            copied={copiedBlock === 'Terminal · run published MCP server'}
            onCopy={copyBlock}
          />
          <CodeBlock
            label="MCP client configuration"
            code={MCP_CONFIG}
            copied={copiedBlock === 'MCP client configuration'}
            onCopy={copyBlock}
          />
          <p className="sdk-note">
            <code>HANDSHAKE_BASE_URL</code> is optional because it defaults to the live service. Add{' '}
            <code>&quot;HANDSHAKE_API_KEY&quot;: &quot;hs_live_YOUR_KEY&quot;</code> to <code>env</code> only when using a
            real metered key.
          </p>
        </section>

        <section className="sdk-section" id="tools" aria-labelledby="tools-title">
          <p className="docs-kicker">REFERENCE · TOOLS</p>
          <h2 id="tools-title">MCP tools exposed by the server.</h2>
          <p>
            Each tool name and behavior matches the merged implementation in <code>mcp/src/index.ts</code>.
          </p>
          <div className="docs-table-wrap">
            <table className="docs-table">
              <thead>
                <tr>
                  <th>Tool</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>handshake_health</strong>
                  </td>
                  <td>Get Handshake service liveness, version, and timestamp.</td>
                </tr>
                <tr>
                  <td>
                    <strong>handshake_signal</strong>
                  </td>
                  <td>
                    Get the pre-sign risk signal for a canonical Solana token mint, including status, score, checks,
                    provider evidence, freshness, and errors.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="docs-links-block">
          <h2>Where to go next</h2>
          <div className="docs-links-row">
            <Link href="/docs#signal-api" className="ghost-pill-btn">
              Signal API Docs →
            </Link>
            <a href="/api/docs" className="ghost-pill-btn">
              Swagger UI →
            </a>
            <a href="/api/docs/json" className="ghost-pill-btn">
              OpenAPI JSON →
            </a>
            <Link href="/dashboard" className="ghost-pill-btn">
              Developer Console →
            </Link>
            <a
              href="https://github.com/sieralabs/handshake/tree/main/mcp"
              target="_blank"
              rel="noreferrer noopener"
              className="ghost-pill-btn"
            >
              MCP Source ↗
            </a>
          </div>
        </div>
      </article>
    </div>
  );
}
