import { expect, test, type Page } from '@playwright/test';
import { PublicKey, Transaction } from '@solana/web3.js';
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token';

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const GENUINE = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const LOOKALIKE = 'GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr';
const ACTIVE_AUTHORITY = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const NO_HOLDERS = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
const TOKEN2022_MISMATCH = '8F7b5m2JH6dHYoXrmSQKDfsiN2XhCq5V7ZABNRm1Tjy2';
const TOKEN2022_DELEGATE = '7oqxuUoCyuuGGEUmhfhSiUTCakoKrjDpVRJHX9SKeRGQ';
const PLAYWRIGHT_PORT = process.env.PLAYWRIGHT_PORT ?? '3101';
const BASE_URL = new URL(process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${PLAYWRIGHT_PORT}`).origin;
const DEVNET_RPC = 'https://api.devnet.solana.com';
const MAINNET_RPC = 'https://api.mainnet-beta.solana.com';
const SENDER = '4ye81p8VLCA1ESN3URKXRsQcKJxrwpqqc4yczQ4QwYuM';
const RECIPIENT = '3Fr1aRxGn1DgXvhv2SaGFgkMefP8yWTJnPiJkcRyeRNx';
const FAKE_SIGNATURE = '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

type Fixture = Record<string, unknown>;

const checks = {
  revokedMint: {
    code: 'REVOKED_MINT_AUTHORITY',
    label: 'Mint authority revoked',
    detail: 'Supply is fixed; mint authority is disabled.',
    severity: 'positive',
    source: 'helius'
  },
  revokedFreeze: {
    code: 'REVOKED_FREEZE_AUTHORITY',
    label: 'Freeze authority disabled',
    detail: 'Token accounts cannot be frozen by an issuer.',
    severity: 'positive',
    source: 'helius'
  },
  activeMint: {
    code: 'ACTIVE_MINT_AUTHORITY',
    label: 'Mint authority active',
    detail: 'An authority key can still mint additional supply.',
    severity: 'warning',
    source: 'helius'
  },
  activeFreeze: {
    code: 'ACTIVE_FREEZE_AUTHORITY',
    label: 'Freeze authority active',
    detail: 'An authority key can freeze token accounts.',
    severity: 'warning',
    source: 'helius'
  },
  knownLookalike: {
    code: 'KNOWN_LOOKALIKE',
    label: 'Known lookalike mint',
    detail: 'This mint is listed as an impersonation of noafKhcTKGZdBFsbWNp77Wtvr9LKkJnJddBmuurH7MT.',
    severity: 'negative',
    source: 'handshake'
  }
} as const;

function fixture(overrides: Fixture = {}): Fixture {
  return {
    status: 'verified',
    score: 100,
    confidence: 100,
    reasons: ['On-chain metadata was returned by Helius.', 'Market data was returned by CoinGecko.'],
    checks: [checks.revokedMint, checks.revokedFreeze],
    token: [{ source: 'coingecko', kind: 'token', data: { name: 'USD Coin', symbol: 'USDC' } }],
    market: [{ source: 'coingecko', kind: 'market', data: { priceUsd: 1, change24h: 0.01, marketCapUsd: 1_000_000, volume24hUsd: 50_000, sparkline: [0.99, 1, 1.01] } }],
    onchain: [{ source: 'helius', kind: 'onchain', data: { mintAuthority: null, freezeAuthority: null, top10Share: 0.41, decimals: 6, supplyUi: 1_000_000 } }],
    checkedAt: '2026-12-10T00:00:00.000Z',
    freshness: 'live',
    sources: ['coingecko', 'helius'],
    ...overrides
  };
}

const fixtures: Record<string, Fixture> = {
  [GENUINE]: fixture({
    token: [{ source: 'coingecko', kind: 'token', data: { name: 'Bonk', symbol: 'BONK' } }],
    market: [{ source: 'coingecko', kind: 'market', data: { priceUsd: 0.00002, change24h: 1.5, marketCapUsd: 1_000_000, volume24hUsd: 50_000, sparkline: [1, 2, 3] } }]
  }),
  [USDC]: fixture({
    status: 'caution',
    score: 40,
    reasons: ['On-chain metadata was returned by Helius.', 'Market data was returned by CoinGecko.', 'Mint authority is active.', 'Freeze authority is active.'],
    checks: [checks.activeMint, checks.activeFreeze],
    onchain: [{ source: 'helius', kind: 'onchain', data: { mintAuthority: 'UsdcMintAuthFixture', freezeAuthority: 'UsdcFreezeAuthFixture', top10Share: 0.41, decimals: 6, supplyUi: 1_000_000 } }]
  }),
  [LOOKALIKE]: fixture({
    status: 'caution',
    score: 40,
    reasons: ['This mint is a known lookalike of a canonical token.', 'Market data was returned by CoinGecko.'],
    checks: [checks.knownLookalike],
    token: [{ source: 'coingecko', kind: 'token', data: { name: 'N0AF', symbol: 'N0AF' } }]
  }),
  [NO_HOLDERS]: fixture({
    checks: [checks.revokedMint, checks.revokedFreeze, {
      code: 'HOLDERS_UNAVAILABLE',
      label: 'Holder data unavailable',
      detail: 'No provider returned top-10 holder concentration for this mint.',
      severity: 'neutral',
      source: 'handshake'
    }],
    token: [{ source: 'coingecko', kind: 'token', data: { name: 'Jupiter', symbol: 'JUP' } }],
    onchain: [{ source: 'helius', kind: 'onchain', data: { mintAuthority: null, freezeAuthority: null, decimals: 6, supplyUi: 10_000_000_000 } }]
  }),
  [ACTIVE_AUTHORITY]: fixture({
    status: 'caution',
    score: 40,
    reasons: ['Mint authority is active.', 'Freeze authority is active.'],
    checks: [checks.activeMint, checks.activeFreeze],
    onchain: [{ source: 'helius', kind: 'onchain', data: { mintAuthority: 'MintAuthFixture', freezeAuthority: 'FreezeAuthFixture', top10Share: 0.41, decimals: 6, supplyUi: 1_000_000 } }]
  }),
  [TOKEN2022_MISMATCH]: fixture({
    token: [{ source: 'coingecko', kind: 'token', data: { name: 'Token 2022 Mismatch', symbol: 'T22M' } }]
  })
};

interface RpcLog {
  methods: string[];
  sentTransactions: string[];
  token2022ParsedReads?: number;
}

function rpcResult(method: string, params: unknown[], log: RpcLog): unknown {
  const context = { slot: 1, apiVersion: '2.0.0' };
  switch (method) {
    case 'getAccountInfo':
      if (params[0] === TOKEN2022_MISMATCH) {
        log.token2022ParsedReads = (log.token2022ParsedReads ?? 0) + 1;
        const extensions = log.token2022ParsedReads === 1
          ? [{ extension: 'mintCloseAuthority', state: {} }]
          : [{ extension: 'permanentDelegate', state: { delegate: TOKEN2022_DELEGATE } }];
        return {
          context,
          value: {
            data: { program: 'spl-token-2022', space: 122, parsed: { type: 'mint', info: { decimals: 6, isInitialized: true, supply: '1000000000000', mintAuthority: null, freezeAuthority: null, extensions } } },
            executable: false,
            lamports: 1_461_600,
            owner: TOKEN_2022_PROGRAM_ID.toBase58(),
            rentEpoch: 0,
            space: 122
          }
        };
      }
      if (params[0] !== ACTIVE_AUTHORITY) return { context, value: null };
      return {
        context,
        value: {
          data: { program: 'spl-token', space: 82, parsed: { type: 'mint', info: { decimals: 6, isInitialized: true, supply: '1000000000000', mintAuthority: 'MintAuthFixture', freezeAuthority: null } } },
          executable: false,
          lamports: 1_461_600,
          owner: TOKEN_PROGRAM_ID.toBase58(),
          rentEpoch: 0,
          space: 82
        }
      };
    case 'getTokenAccountBalance':
      return { context, value: { amount: '25000000', decimals: 6, uiAmount: 25, uiAmountString: '25' } };
    case 'getLatestBlockhash':
      return { context, value: { blockhash: 'EETubP5AKHgjPAhzPAFcb8BAY1hMH639CWCFTqi3hq1k', lastValidBlockHeight: 1_000 } };
    case 'sendTransaction':
      log.sentTransactions.push(String(params[0]));
      return FAKE_SIGNATURE;
    case 'getSignatureStatuses':
      return { context, value: [{ slot: 2, confirmations: null, err: null, confirmationStatus: 'confirmed' }] };
    default:
      throw new Error(`Unexpected RPC method in E2E: ${method}`);
  }
}

async function installTestWallet(page: Page): Promise<void> {
  await page.addInitScript((address) => {
    (window as unknown as { solana: unknown }).solana = {
      isPhantom: true,
      connect: async () => ({ publicKey: { toString: () => address } }),
      // Adds a placeholder signature; the mocked RPC accepts it without verifying signatures.
      signTransaction: async (transaction: { signatures: Array<{ signature: Uint8Array | null }> }) => {
        transaction.signatures[0].signature = new Uint8Array(64).fill(7);
        return transaction;
      }
    };
  }, SENDER);
}

async function installFixtures(page: Page, rpcLog: RpcLog = { methods: [], sentTransactions: [] }): Promise<string[]> {
  const requestedMints: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === DEVNET_RPC || url.origin === MAINNET_RPC) {
      const body = route.request().postDataJSON() as { id: unknown; method: string; params?: unknown[] };
      rpcLog.methods.push(body.method);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ jsonrpc: '2.0', id: body.id, result: rpcResult(body.method, body.params ?? [], rpcLog) })
      });
      return;
    }
    if (url.pathname.startsWith('/api/signal/')) {
      const mint = decodeURIComponent(url.pathname.slice('/api/signal/'.length));
      requestedMints.push(mint);
      const response = fixtures[mint];
      await route.fulfill({
        status: response ? 200 : 404,
        contentType: 'application/json',
        body: JSON.stringify(response ?? { error: { code: 'not_found', message: 'Fixture not found.' } })
      });
      return;
    }
    if (url.origin === BASE_URL) {
      await route.continue();
      return;
    }
    await route.abort();
  });
  return requestedMints;
}

test.describe('Signal Card browser flow', () => {
  test('loads the homepage with a mint input and no wallet connected', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/');

    await expect(page.getByLabel('Solana mint address')).toBeVisible();
    await expect(page.getByText('No wallet connected')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inspect this mint' })).toBeDisabled();
  });

  test('shows a clear validation error and makes no API request for an invalid mint', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill('not-a-solana-mint');
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    await expect(page.locator('p.input-error[role="alert"]')).toContainText('Enter a valid canonical Solana mint address');
    expect(requestedMints).toEqual([]);
  });

  test('renders a genuine Signal Card for a token with no active authorities', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(GENUINE);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const card = page.locator('.result-card');
    await expect(card.getByText('Genuine signal')).toBeVisible();
    await expect(card.getByRole('heading', { name: /Bonk/ })).toBeVisible();
    await expect(card.locator('.score-badge').getByText('100', { exact: true })).toBeVisible();
    await expect(card.getByText('Mint authority revoked')).toBeVisible();
    await expect(card.getByText('Freeze authority disabled')).toBeVisible();
    expect(requestedMints).toEqual([GENUINE]);
  });

  test('renders USDC with score, authority caution, market data, holders, and attribution', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(USDC);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const card = page.locator('.result-card');
    await expect(card.getByText('Caution · issuer keys active')).toBeVisible();
    await expect(card.getByRole('heading', { name: /USD Coin/ })).toBeVisible();
    await expect(card.locator('.score-badge').getByText('40', { exact: true })).toBeVisible();
    await expect(card.getByText('Mint authority active')).toBeVisible();
    await expect(card.getByText('Freeze authority active')).toBeVisible();
    await expect(card.getByText('$1.00', { exact: true })).toBeVisible();
    await expect(card.getByText('Top-10 Holders (41.0% of supply)')).toBeVisible();
    await expect(card.getByText('via Solana RPC', { exact: true })).toBeVisible();
    await expect(card.getByText('Token Standard')).toBeVisible();
    await expect(card.getByText('Market Cap (All Chains)')).toBeVisible();
    await expect(card.getByText('Total Supply (Solana)')).toBeVisible();
    await expect(card.getByText(/0\/60 authority/i).first()).toBeVisible();
    await expect(card.getByText('1M', { exact: true })).toBeVisible();
    await expect(card.getByRole('link', { name: 'CoinGecko' })).toHaveAttribute('href', 'https://www.coingecko.com/en/api');
    expect(requestedMints).toEqual([USDC]);
  });

  test('renders active-authority caution from a deterministic fixture', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(ACTIVE_AUTHORITY);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const card = page.locator('.result-card');
    await expect(card.getByText('Caution · issuer keys active')).toBeVisible();
    await expect(card.locator('.score-badge').getByText('40', { exact: true })).toBeVisible();
    await expect(card.getByText('Mint authority active')).toBeVisible();
    await expect(card.getByText('Freeze authority active')).toBeVisible();
    expect(requestedMints).toEqual([ACTIVE_AUTHORITY]);
  });

  test('renders the known lookalike caution path from the registry fixture', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(LOOKALIKE);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const card = page.locator('.result-card');
    await expect(card.getByText('Lookalike / caution')).toBeVisible();
    await expect(card.getByText('Known lookalike mint')).toBeVisible();
    expect(requestedMints).toEqual([LOOKALIKE]);
  });

  test('offers a labelled demo preset for the known lookalike', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Demo: known lookalike' }).click();
    await expect(page.getByLabel('Solana mint address')).toHaveValue(LOOKALIKE);
    await expect(page.locator('.result-card').getByText('Known lookalike mint')).toBeVisible();
    expect(requestedMints).toEqual([LOOKALIKE]);
  });

  test('does not claim authorities are revoked when authority fields are omitted, and distinguishes Token-2022 delegate verdicts', async ({ page }) => {
    await page.route('**/api/signal/*', async (route, request) => {
      const mint = decodeURIComponent(new URL(request.url()).pathname.split('/').pop() ?? '');
      if (mint === GENUINE) {
        return route.fulfill({
          json: fixture({
            checks: [{ code: 'ONCHAIN_METADATA', label: 'On-chain asset verified', detail: 'Asset account returned by Helius.', severity: 'positive', source: 'helius' }],
            onchain: [{ source: 'helius', kind: 'onchain', data: { decimals: 6, supplyUi: 1_000_000 } }]
          })
        });
      }
      if (mint === TOKEN2022_MISMATCH) {
        return route.fulfill({
          json: fixture({
            status: 'caution',
            checks: [checks.revokedMint, checks.revokedFreeze, { code: 'PERMANENT_DELEGATE', label: 'Permanent delegate', detail: 'Active delegate', severity: 'warning', source: 'helius' }]
          })
        });
      }
      return route.fulfill({
        json: fixture({
          status: 'caution',
          checks: [checks.revokedMint, checks.revokedFreeze, { code: 'PERMANENT_DELEGATE_UNKNOWN', label: 'Permanent delegate unknown', detail: 'Unconfirmed', severity: 'warning', source: 'helius' }]
        })
      });
    });

    await page.goto('/');
    await page.getByLabel('Solana mint address').fill(GENUINE);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    const card = page.locator('.result-card');
    await expect(card.getByText('Genuine signal')).toBeVisible();
    await expect(card.getByText(/no active mint or freeze authority was reported/i)).toBeVisible();
    await expect(card.getByText(/authorities are revoked/i)).toHaveCount(0);

    await page.getByLabel('Solana mint address').fill(TOKEN2022_MISMATCH);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await expect(card.getByText(/Token-2022 permanent delegate detected/i)).toBeVisible();

    await page.getByLabel('Solana mint address').fill(USDC);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await expect(card.getByText(/Token-2022 permanent delegate status could not be confirmed/i)).toBeVisible();
  });

  test('shows holder data unavailable instead of decimals or supply', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(NO_HOLDERS);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const holders = page.locator('.onchain-pill-box').filter({ hasText: 'Top-10 Holders' });
    await expect(holders.getByText('Holder data unavailable')).toBeVisible();
    await expect(holders).not.toContainText('dec');
  });
});

test.describe('Share link', () => {
  test('copies a working share URL and shows visible confirmation', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE_URL });
    await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(GENUINE);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await page.getByRole('button', { name: 'Share link' }).click();

    const expected = `${BASE_URL}/?mint=${GENUINE}`;
    await expect(page.getByRole('button', { name: 'Link copied ✓' })).toBeVisible();
    await expect(page.locator('.toast[role="status"]')).toHaveText(`Link copied: ${expected}`);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);

    const shared = await context.newPage();
    const sharedMints = await installFixtures(shared);
    await shared.goto(expected);
    await expect(shared.getByLabel('Solana mint address')).toHaveValue(GENUINE);
    await expect(shared.locator('.result-card').getByText('Genuine signal')).toBeVisible();
    await shared.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'inspect', exact: true }).click();
    await expect(shared).toHaveURL(new RegExp(`\\?mint=${GENUINE}#check$`));
    await shared.reload();
    await expect(shared.getByLabel('Solana mint address')).toHaveValue(GENUINE);
    await expect(shared.locator('.result-card').getByText('Genuine signal')).toBeVisible();
    expect(sharedMints).toEqual([GENUINE, GENUINE]);
  });

  test('redirects legacy #rules and #surfaces bookmarks to /architecture anchors', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/#rules');
    await expect(page).toHaveURL(/\/architecture#rules$/);
    await expect(page.locator('#rules')).toBeVisible();

    await page.goto('/#surfaces');
    await expect(page).toHaveURL(/\/architecture#surfaces$/);
    await expect(page.locator('#surfaces')).toBeVisible();
    await expect(page.locator('#pipeline')).toBeVisible();
    await expect(page.locator('#transfer-guard')).toBeVisible();
  });

  test('renders documentation, terms, and privacy pages cleanly', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/docs');
    await expect(page.getByRole('heading', { name: 'What is handshake' })).toBeVisible();
    await page.getByRole('navigation', { name: 'docs' }).getByRole('button', { name: 'Signal API reference' }).click();
    await expect(page.getByRole('heading', { name: 'Signal API reference' })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('heading', { name: 'What is handshake' })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('heading', { name: 'Signal API reference' })).toBeVisible();

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/docs');
    await page.getByRole('button', { name: /NEXT.*Inspect a mint/ }).click();
    await expect(page.getByRole('heading', { name: 'Inspect a mint' })).toBeInViewport();

    await page.goto('/terms');
    await expect(page.getByRole('heading', { name: 'the terms.' })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('heading', { name: 'privacy.' })).toBeVisible();
  });

  test('renders pitch deck in header and footer with interactive 10-slide stage and mobile responsiveness', async ({ page }) => {
    await installFixtures(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const headerLink = page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'pitch deck', exact: true });
    const footerLink = page.locator('footer.site-footer').getByRole('link', { name: 'Pitch Deck', exact: true });
    await expect(headerLink).toHaveAttribute('href', '/pitch');
    await expect(footerLink).toHaveAttribute('href', '/pitch');

    await headerLink.click();
    await expect(page).toHaveURL(/\/pitch$/);
    await expect(page.getByText('GENUINE SIGNAL BENCHMARK · 100/100')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'verify every solana mint before you sign.' })).toBeVisible();

    await page.getByRole('button', { name: /Next Slide/ }).click();
    await expect(page.getByRole('heading', { name: /blind signing & lookalike mints/ })).toBeVisible();

    await page.getByRole('navigation', { name: 'Pitch deck slide index' }).getByRole('button', { name: /04\s*100\/100 Score/ }).click();
    await expect(page.getByRole('heading', { name: /calibrated 0–100 scoring/ })).toBeVisible();

    await page.getByRole('button', { name: 'Speaker Notes' }).click();
    await expect(page.getByLabel('Speaker notes')).toContainText('BONK/JUP at 100/100');

    await page.getByRole('button', { name: 'All 10 Slides' }).click();
    await expect(page.locator('.deck-all-slides .slide-frame')).toHaveCount(10);

    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(desktopOverflow).toBeLessThanOrEqual(0);

    await page.setViewportSize({ width: 375, height: 812 });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(mobileOverflow).toBeLessThanOrEqual(0);
  });
});

test.describe('Pricing', () => {
  test('shows three tiers with a free Explorer and explicit billing periods', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/');

    const pricing = page.locator('#pricing');
    await expect(pricing.getByRole('heading', { name: 'Free to inspect. Paid for scale.' })).toBeVisible();
    const cards = pricing.locator('.pricing-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('Explorer');
    await expect(cards.nth(0)).toContainText('0 USDC');
    await expect(cards.nth(1)).toContainText('Pro');
    await expect(cards.nth(1)).toContainText('10 USDC');
    await expect(cards.nth(1)).toContainText('per month');
    await expect(cards.nth(2)).toContainText('Institutional');
    await expect(cards.nth(2)).toContainText('50 USDC');
    await expect(cards.nth(2)).toContainText('per month');
  });

  test('keeps the mobile layout within the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await installFixtures(page);
    await page.goto('/');

    const cards = page.locator('#pricing .pricing-card');
    await cards.nth(2).scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const first = await cards.nth(0).boundingBox();
    const second = await cards.nth(1).boundingBox();
    expect(first && second && second.y > first.y + first.height - 1).toBe(true);
    expect(first!.x + first!.width).toBeLessThanOrEqual(375);
  });
});

test.describe('Safe SPL send', () => {
  test('requires explicit risk confirmation, then signs, submits, and shows a receipt', async ({ page }) => {
    const rpcLog: RpcLog = { methods: [], sentTransactions: [] };
    await installTestWallet(page);
    const requestedMints = await installFixtures(page, rpcLog);
    await page.goto('/');

    await page.getByRole('button', { name: 'Connect wallet' }).click();
    await expect(page.getByText('Wallet connected')).toBeVisible();
    await page.getByRole('button', { name: 'Send', exact: true }).click();

    await page.getByLabel('Solana mint address').fill(ACTIVE_AUTHORITY);
    await page.getByLabel('Transfer amount').fill('1.5');
    await page.getByLabel('Recipient wallet address').fill(RECIPIENT);
    await page.getByLabel('Send on network').selectOption('devnet');
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await expect(page.locator('.result-card').getByText('Caution · issuer keys active')).toBeVisible();

    const gate = page.getByRole('group', { name: 'Risk confirmation' });
    await expect(gate).toContainText('Mint authority is active.');
    await expect(gate).toContainText('Freeze authority is active.');
    const sendButton = page.getByRole('button', { name: /Sign and send transfer/ });
    await expect(sendButton).toBeDisabled();
    await expect(page.getByText('Confirm the warnings above to continue.')).toBeVisible();

    await gate.getByLabel('I reviewed these warnings and still want to send this token.').check();
    await expect(sendButton).toBeEnabled();
    await sendButton.click();

    const receipt = page.getByRole('status', { name: 'Transfer receipt' });
    await expect(receipt).toContainText('Transfer confirmed');
    await expect(receipt).toContainText('1.5');
    await expect(receipt).toContainText(RECIPIENT);
    await expect(receipt).toContainText(FAKE_SIGNATURE);
    await expect(receipt.getByRole('link', { name: /View on Solana Explorer/ })).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${FAKE_SIGNATURE}?cluster=devnet`
    );

    expect(requestedMints).toEqual([ACTIVE_AUTHORITY]);
    expect(rpcLog.sentTransactions).toHaveLength(1);
    const sent = Transaction.from(Buffer.from(rpcLog.sentTransactions[0], 'base64'));
    const mint = new PublicKey(ACTIVE_AUTHORITY);
    const transfer = sent.instructions.find((ix) => ix.programId.equals(TOKEN_PROGRAM_ID) && ix.data[0] === 12);
    expect(transfer?.keys[2].pubkey.toBase58()).toBe(getAssociatedTokenAddressSync(mint, new PublicKey(RECIPIENT)).toBase58());
    expect(transfer?.keys[3].pubkey.toBase58()).toBe(SENDER);
    expect(sent.feePayer?.toBase58()).toBe(SENDER);
  });

  test('clears the risk confirmation when another token is chosen', async ({ page }) => {
    await installTestWallet(page);
    await installFixtures(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Connect wallet' }).click();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByLabel('Solana mint address').fill(ACTIVE_AUTHORITY);
    await page.getByLabel('Transfer amount').fill('1');
    await page.getByLabel('Recipient wallet address').fill(RECIPIENT);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    const ack = page.getByLabel('I reviewed these warnings and still want to send this token.');
    await ack.check();
    await expect(page.getByRole('button', { name: /Sign and send transfer/ })).toBeEnabled();

    await page.getByRole('button', { name: 'Demo: known lookalike' }).click();
    await expect(page.getByRole('group', { name: 'Risk confirmation' })).toContainText('known lookalike');
    await expect(ack).not.toBeChecked();
    await expect(page.getByRole('button', { name: /Sign and send transfer/ })).toBeDisabled();
  });

  test('requires confirmation for a Genuine mainnet card when sending on devnet', async ({ page }) => {
    await installTestWallet(page);
    await installFixtures(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Connect wallet' }).click();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByLabel('Solana mint address').fill(GENUINE);
    await page.getByLabel('Transfer amount').fill('1');
    await page.getByLabel('Recipient wallet address').fill(RECIPIENT);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await expect(page.locator('.result-card').getByText('Genuine signal')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Risk confirmation' })).toHaveCount(0);

    await page.getByLabel('Send on network').selectOption('devnet');
    await expect(page.getByRole('group', { name: 'Risk confirmation' })).toContainText('does not verify the mint on the selected network');
    await expect(page.getByRole('button', { name: /Sign and send transfer/ })).toBeDisabled();
  });

  test('pauses sending until an earlier unconfirmed transfer is reconciled', async ({ page }) => {
    await installTestWallet(page);
    await installFixtures(page);
    await page.addInitScript((pending) => {
      if (!window.sessionStorage.getItem('seeded')) {
        window.localStorage.setItem('handshake.pending.send.v1', JSON.stringify(pending));
        window.sessionStorage.setItem('seeded', '1');
      }
    }, { signature: FAKE_SIGNATURE, cluster: 'devnet', lastValidBlockHeight: 1_000, mint: ACTIVE_AUTHORITY, recipient: RECIPIENT, amountUi: '1' });
    await page.goto('/');

    await page.getByRole('button', { name: 'Connect wallet' }).click();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByLabel('Solana mint address').fill(ACTIVE_AUTHORITY);
    await page.getByLabel('Transfer amount').fill('1');
    await page.getByLabel('Recipient wallet address').fill(RECIPIENT);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await page.getByLabel('I reviewed these warnings and still want to send this token.').check();

    const pending = page.getByRole('status', { name: 'Pending transfer' });
    await expect(pending).toContainText(FAKE_SIGNATURE);
    await expect(page.getByRole('button', { name: /Sign and send transfer/ })).toBeDisabled();
    await expect(page.getByText('Check the earlier transfer below before sending again.')).toBeVisible();

    await page.reload();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('status', { name: 'Pending transfer' })).toContainText(FAKE_SIGNATURE);
    await page.getByRole('button', { name: 'Check transfer status' }).click();
    await expect(page.getByText('The earlier transfer confirmed on-chain. Do not send it again.')).toBeVisible();
    await expect(page.getByRole('status', { name: 'Pending transfer' })).toHaveCount(0);
  });

  test('rejects comma decimals instead of reinterpreting the amount', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByLabel('Transfer amount').fill('1,5');
    await expect(page.getByText('using a dot for decimals and no commas')).toBeVisible();
  });

  test('blocks sending until a valid recipient is typed', async ({ page }) => {
    await installTestWallet(page);
    await installFixtures(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Connect wallet' }).click();
    await page.getByLabel('Solana mint address').fill(GENUINE);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await expect(page.locator('.result-card').getByText('Genuine signal')).toBeVisible();
    await page.getByRole('button', { name: /Proceed to Safe Send/ }).click();
    await expect(page.getByLabel('Transfer amount')).toBeFocused();
    await page.getByLabel('Transfer amount').fill('1');

    await page.getByLabel('Recipient wallet address').fill('not-a-wallet');
    await expect(page.locator('p.input-error[role="alert"]')).toContainText('canonical Solana address');
    await expect(page.getByRole('button', { name: /Sign and send transfer/ })).toBeDisabled();
    await expect(page.getByRole('group', { name: 'Risk confirmation' })).toHaveCount(0);
  });

  test('requires acknowledgement when the authoritative read first detects a permanent delegate', async ({ page }) => {
    const rpcLog: RpcLog = { methods: [], sentTransactions: [] };
    await installTestWallet(page);
    await installFixtures(page, rpcLog);
    await page.goto('/');

    await page.getByRole('button', { name: 'Connect wallet' }).click();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByLabel('Solana mint address').fill(TOKEN2022_MISMATCH);
    await page.getByLabel('Transfer amount').fill('1');
    await page.getByLabel('Recipient wallet address').fill(RECIPIENT);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();
    await expect(page.locator('.result-card').getByText('Genuine signal')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Risk confirmation' })).toHaveCount(0);

    const sendButton = page.getByRole('button', { name: /Sign and send transfer/ });
    await sendButton.click();
    const gate = page.getByRole('group', { name: 'Risk confirmation' });
    await expect(gate).toContainText('The selected network reports a permanent delegate');
    await expect(sendButton).toBeDisabled();
    expect(rpcLog.sentTransactions).toHaveLength(0);

    await gate.getByLabel('I reviewed these warnings and still want to send this token.').check();
    await expect(sendButton).toBeEnabled();
    await sendButton.click();

    const receipt = page.getByRole('status', { name: 'Transfer receipt' });
    await expect(receipt).toContainText('Transfer confirmed');
    expect(rpcLog.sentTransactions).toHaveLength(1);
    const sent = Transaction.from(Buffer.from(rpcLog.sentTransactions[0], 'base64'));
    const transfer = sent.instructions.find((ix) => ix.programId.equals(TOKEN_2022_PROGRAM_ID) && ix.data[0] === 12);
    expect(transfer?.keys[2].pubkey.toBase58()).toBe(
      getAssociatedTokenAddressSync(new PublicKey(TOKEN2022_MISMATCH), new PublicKey(RECIPIENT), false, TOKEN_2022_PROGRAM_ID).toBase58()
    );
  });

  test('blocks a concurrent send in another tab while the first wallet signature is pending', async ({ context }) => {
    const rpcLog: RpcLog = { methods: [], sentTransactions: [] };
    const page1 = await context.newPage();
    const page2 = await context.newPage();

    await page1.addInitScript((address) => {
      (window as unknown as { solana: unknown; __releaseSign?: () => void }).solana = {
        isPhantom: true,
        connect: async () => ({ publicKey: { toString: () => address } }),
        signTransaction: (transaction: { signatures: Array<{ signature: Uint8Array | null }> }) =>
          new Promise((resolve) => {
            (window as unknown as { __releaseSign?: () => void }).__releaseSign = () => {
              transaction.signatures[0].signature = new Uint8Array(64).fill(7);
              resolve(transaction);
            };
          })
      };
    }, SENDER);
    await installTestWallet(page2);
    await installFixtures(page1, rpcLog);
    await installFixtures(page2, rpcLog);

    for (const p of [page1, page2]) {
      await p.goto('/');
      await p.getByRole('button', { name: 'Connect wallet' }).click();
      await p.getByRole('button', { name: 'Send', exact: true }).click();
      await p.getByLabel('Solana mint address').fill(ACTIVE_AUTHORITY);
      await p.getByLabel('Transfer amount').fill('1');
      await p.getByLabel('Recipient wallet address').fill(RECIPIENT);
      await p.getByLabel('Send on network').selectOption('devnet');
      await p.getByRole('button', { name: 'Inspect this mint' }).click();
      await expect(p.locator('.result-card').getByText('Caution · issuer keys active')).toBeVisible();
      await p.getByRole('group', { name: 'Risk confirmation' }).getByLabel('I reviewed these warnings and still want to send this token.').check();
    }

    await page1.getByRole('button', { name: /Sign and send transfer/ }).click();
    await expect(page1.getByRole('button', { name: /Approve the transfer in your wallet/ })).toBeVisible();

    await page2.getByRole('button', { name: /Sign and send transfer/ }).click();
    await expect(page2.getByText('Another transfer is currently in progress in another tab.')).toBeVisible();
    expect(rpcLog.sentTransactions).toHaveLength(0);

    await page1.evaluate(() => (window as unknown as { __releaseSign?: () => void }).__releaseSign?.());
    await expect(page1.getByRole('status', { name: 'Transfer receipt' })).toContainText('Transfer confirmed');
    expect(rpcLog.sentTransactions).toHaveLength(1);
  });
});
