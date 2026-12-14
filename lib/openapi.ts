export const HANDSHAKE_OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'Handshake API',
    version: '0.1.0',
    description:
      'Pre-sign Solana token verification & Token-2022 permanent delegate safety API. Screens exact Base58 mints across CoinGecko Pro, Helius/Solana Mainnet RPC, and curated lookalike checks, plus self-serve Ed25519 SIWS API keys and Mainnet SPL USDC billing.',
    contact: {
      name: 'SIERA Labs',
      email: 'hello@sieralabs.com',
      url: 'https://github.com/sieralabs/handshake'
    },
    license: {
      name: 'MIT',
      url: 'https://github.com/sieralabs/handshake/blob/main/LICENSE'
    }
  },
  servers: [
    { url: 'https://handshake.sieralabs.com', description: 'Production host' },
    { url: '/', description: 'Current origin' }
  ],
  tags: [
    { name: 'Health & Docs', description: 'Runtime health and interactive API specifications' },
    { name: 'Signal Verification', description: 'Pre-sign Solana SPL & Token-2022 mint verification' },
    { name: 'SIWS Authentication', description: 'Passwordless Ed25519 Sign-In With Solana session endpoints' },
    { name: 'API Keys & Billing', description: 'API key issuance, rotation, revocation, and Mainnet SPL USDC upgrades' }
  ],
  components: {
    securitySchemes: {
      ApiKeyHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: 'Metered Handshake API key (`hs_live_...`). Optional for public rate-limited reads.'
      },
      ApiKeyBearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Bearer `hs_live_...` API key for metered `/api/signal/{mint}` requests.'
      },
      SessionBearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Bearer `hs_sess_...` SIWS session token for dashboard, API key management, and billing routes.'
      },
      SessionCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'handshake_session',
        description: 'HttpOnly SIWS dashboard session cookie set by POST /api/auth/verify.'
      }
    }
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health & Docs'],
        summary: 'Runtime health check',
        responses: {
          '200': { description: 'Service status, name, version, and ISO timestamp' }
        }
      }
    },
    '/api/signal/{mint}': {
      get: {
        tags: ['Signal Verification'],
        summary: 'Verify a canonical Solana SPL or Token-2022 mint pre-sign',
        security: [{}, { ApiKeyHeader: [] }, { ApiKeyBearerAuth: [] }],
        parameters: [
          {
            name: 'mint',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
            description: 'Canonical Solana Base58 token mint address'
          }
        ],
        responses: {
          '200': {
            description:
              'Signal report (`status`, `score`, `confidence`, `freshness`, `sources`, `checks`, market & authority evidence)'
          },
          '400': { description: 'Malformed or non-canonical Solana mint' },
          '401': { description: 'Invalid or revoked API key' },
          '403': { description: 'Expired trial or wallet entitlement restriction' },
          '429': { description: 'Rate limit or monthly quota reached' },
          '503': { description: 'Upstream providers returned an error state (`status: "error"`)' }
        }
      }
    },
    '/api/auth/challenge': {
      post: {
        tags: ['SIWS Authentication'],
        summary: 'Issue an Ed25519 Sign-In With Solana challenge message',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['wallet'],
                properties: {
                  wallet: { type: 'string', description: 'Solana Base58 wallet public key' }
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Challenge nonce, statement message, and expiry' },
          '400': { description: 'Malformed JSON or invalid wallet' },
          '429': { description: 'Auth IP rate limit reached' }
        }
      }
    },
    '/api/auth/verify': {
      post: {
        tags: ['SIWS Authentication'],
        summary: 'Verify SIWS signature and issue HttpOnly session cookie',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['wallet', 'nonce', 'signature'],
                properties: {
                  wallet: { type: 'string' },
                  nonce: { type: 'string' },
                  signature: { type: 'string', description: 'Base58 or base64 Ed25519 signature bytes' }
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Authenticated wallet and session expiry (`Set-Cookie: handshake_session`)' },
          '400': { description: 'Malformed JSON or missing fields' },
          '401': { description: 'Signature or nonce validation failed' }
        }
      }
    },
    '/api/auth/session': {
      get: {
        tags: ['SIWS Authentication'],
        summary: 'Inspect active SIWS session and wallet entitlement',
        security: [{}, { SessionCookie: [] }, { SessionBearerAuth: [] }],
        responses: {
          '200': { description: 'Session authentication flag, wallet, and active plan entitlement' }
        }
      },
      delete: {
        tags: ['SIWS Authentication'],
        summary: 'Sign out and clear HttpOnly session cookie',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        responses: {
          '200': { description: 'Session revoked (`authenticated: false`)' }
        }
      }
    },
    '/api/keys': {
      get: {
        tags: ['API Keys & Billing'],
        summary: 'List wallet API keys and monthly usage',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        responses: {
          '200': { description: 'Keys list and monthly usage breakdown' },
          '401': { description: 'Authentication required' }
        }
      },
      post: {
        tags: ['API Keys & Billing'],
        summary: 'Create a self-serve Explorer or 14-day Pro Trial API key',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  label: { type: 'string', description: 'Optional friendly key label' },
                  tier: { type: 'string', enum: ['explorer', 'pro_trial', 'pro', 'institutional'] }
                }
              }
            }
          }
        },
        responses: {
          '201': { description: 'Created `hs_live_...` API key (secret shown once)' },
          '400': { description: 'Invalid JSON or key quota reached' },
          '401': { description: 'Authentication required' }
        }
      },
      delete: {
        tags: ['API Keys & Billing'],
        summary: 'Revoke an API key by query ?id or JSON body { id }',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Key ID to revoke (optional if provided in JSON body)'
          }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  id: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Revoked key summary' },
          '400': { description: 'Missing API key id' },
          '401': { description: 'Authentication required' }
        }
      }
    },
    '/api/keys/rotate': {
      post: {
        tags: ['API Keys & Billing'],
        summary: 'Rotate an existing API key secret while preserving tier & quota',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Rotated `hs_live_...` secret (shown once)' },
          '400': { description: 'Malformed JSON or missing key id' },
          '401': { description: 'Authentication required' }
        }
      }
    },
    '/api/billing/intent': {
      post: {
        tags: ['API Keys & Billing'],
        summary: 'Create a Mainnet SPL USDC upgrade intent',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tier'],
                properties: {
                  tier: { type: 'string', enum: ['pro', 'institutional'] }
                }
              }
            }
          }
        },
        responses: {
          '201': { description: 'Intent with treasury ATA, atomic USDC amount, and expected memo (`handshake:<id>`)' },
          '400': { description: 'Invalid tier' },
          '401': { description: 'Authentication required' }
        }
      }
    },
    '/api/billing/cancel': {
      post: {
        tags: ['API Keys & Billing'],
        summary: 'Cancel a pending Mainnet SPL USDC checkout intent',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['intentId'],
                properties: {
                  intentId: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Cancelled intent status' },
          '400': { description: 'Missing intentId' },
          '401': { description: 'Authentication required' }
        }
      }
    },
    '/api/billing/confirm': {
      post: {
        tags: ['API Keys & Billing'],
        summary: 'Verify on-chain Mainnet SPL USDC transfer and activate Pro / Institutional tier',
        security: [{ SessionCookie: [] }, { SessionBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['intentId', 'txSignature'],
                properties: {
                  intentId: { type: 'string' },
                  txSignature: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Settled payment and updated wallet entitlement' },
          '400': { description: 'Missing parameters or unverified transfer' },
          '401': { description: 'Authentication required' }
        }
      }
    },
    '/api/docs': {
      get: {
        tags: ['Health & Docs'],
        summary: 'Interactive Swagger UI documentation',
        responses: {
          '200': { description: 'HTML Swagger UI explorer' }
        }
      }
    },
    '/api/docs/json': {
      get: {
        tags: ['Health & Docs'],
        summary: 'OpenAPI 3.0.3 JSON specification',
        responses: {
          '200': { description: 'Machine-readable OpenAPI JSON document' }
        }
      }
    }
  }
} as const;

export function renderHandshakeSwaggerHtml(): string {
  return `<!doctype html>
<html lang="en" style="background:#120e0b;color:#f7f1e8;color-scheme:dark">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <title>Handshake — OpenAPI / Swagger UI</title>
    <style>
      :root { color-scheme: dark; }
      html, body {
        margin: 0;
        padding: 0;
        background: #120e0b;
        color: #f7f1e8;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
    </style>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css" crossorigin="anonymous" />
    <style>
      .hs-sw-bar {
        position: sticky;
        top: 0;
        z-index: 20;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 24px;
        background: rgba(18, 14, 11, 0.94);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(247, 241, 232, 0.14);
      }
      .hs-sw-brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-weight: 700;
        font-size: 15px;
        color: #f7f1e8;
        text-decoration: none;
      }
      .hs-sw-badge {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        padding: 3px 9px;
        border-radius: 999px;
        color: #ff9640;
        border: 1px solid rgba(255, 150, 64, 0.4);
        background: rgba(255, 150, 64, 0.12);
      }
      .hs-sw-links {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .hs-sw-links a {
        color: #e6d7c7;
        text-decoration: none;
        font-size: 13px;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid rgba(247, 241, 232, 0.16);
        background: rgba(255, 255, 255, 0.03);
      }
      .hs-sw-links a:hover {
        color: #fff;
        border-color: rgba(255, 150, 64, 0.55);
      }
      .hs-sw-links a.primary {
        color: #16100a;
        background: #ff9640;
        border-color: #ff9640;
        font-weight: 600;
      }
      #swagger-ui {
        max-width: 1240px;
        margin: 0 auto;
        padding: 20px 24px 64px;
      }
      .swagger-ui, .swagger-ui .info .title, .swagger-ui .opblock-tag,
      .swagger-ui .opblock .opblock-summary-path,
      .swagger-ui .opblock .opblock-summary-description,
      .swagger-ui .tab li, .swagger-ui label, .swagger-ui table thead tr td,
      .swagger-ui table thead tr th, .swagger-ui .parameter__name,
      .swagger-ui .response-col_status, .swagger-ui .response-col_description,
      .swagger-ui .markdown p, .swagger-ui .markdown code {
        color: #efe7dd !important;
      }
      .swagger-ui .info .title small {
        background: #231c17 !important;
        color: #ff9640 !important;
      }
      .swagger-ui .scheme-container {
        background: #1a1511 !important;
        border: 1px solid rgba(247, 241, 232, 0.12);
        border-radius: 14px;
        box-shadow: none !important;
      }
      .swagger-ui .opblock {
        background: #1a1511 !important;
        border-color: rgba(247, 241, 232, 0.14) !important;
        border-radius: 12px !important;
      }
      .swagger-ui .opblock .opblock-section-header {
        background: #231c17 !important;
      }
      .swagger-ui input, .swagger-ui select, .swagger-ui textarea {
        background: #120e0b !important;
        color: #f7f1e8 !important;
        border-color: rgba(247, 241, 232, 0.22) !important;
      }
      .swagger-ui .btn {
        color: #f7f1e8 !important;
        border-color: rgba(247, 241, 232, 0.25) !important;
      }
      .swagger-ui .btn.execute {
        background: #ff9640 !important;
        color: #16100a !important;
        border-color: #ff9640 !important;
        font-weight: 600 !important;
      }
      .swagger-ui svg { fill: currentColor; }
    </style>
  </head>
  <body>
    <div class="hs-sw-bar">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <a class="hs-sw-brand" href="/">handshake.</a>
        <span class="hs-sw-badge">OpenAPI / Swagger UI</span>
      </div>
      <div class="hs-sw-links">
        <a href="/">← Inspector</a>
        <a href="/docs">Docs</a>
        <a href="/sdk-mcp">SDK + MCP</a>
        <a href="/architecture">Architecture</a>
        <a href="/dashboard">Console</a>
        <a class="primary" href="/api/docs/json">OpenAPI JSON</a>
      </div>
    </div>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js" crossorigin="anonymous"></script>
    <script>
      window.addEventListener("load", function () {
        if (window.SwaggerUIBundle) {
          window.SwaggerUIBundle({
            url: "/api/docs/json",
            dom_id: "#swagger-ui",
            deepLinking: true,
            defaultModelsExpandDepth: 1,
            docExpansion: "list",
            tryItOutEnabled: true
          });
        }
      });
    </script>
  </body>
</html>`;
}
