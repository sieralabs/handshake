import { expect, test, type Page } from '@playwright/test';

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const LOOKALIKE = 'GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr';
const ACTIVE_AUTHORITY = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const BASE_URL = 'http://127.0.0.1:3101';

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
    detail: 'This mint is listed as an impersonation of EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v.',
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
  [USDC]: fixture(),
  [LOOKALIKE]: fixture({
    status: 'caution',
    score: 40,
    reasons: ['This mint is a known lookalike of a canonical token.', 'Market data was returned by CoinGecko.'],
    checks: [checks.knownLookalike],
    token: [{ source: 'coingecko', kind: 'token', data: { name: 'Lookalike USD Coin', symbol: 'USDC' } }]
  }),
  [ACTIVE_AUTHORITY]: fixture({
    status: 'caution',
    score: 40,
    reasons: ['Mint authority is active.', 'Freeze authority is active.'],
    checks: [checks.activeMint, checks.activeFreeze],
    onchain: [{ source: 'helius', kind: 'onchain', data: { mintAuthority: 'MintAuthFixture', freezeAuthority: 'FreezeAuthFixture', top10Share: 0.41, decimals: 6, supplyUi: 1_000_000 } }]
  })
};

async function installFixtures(page: Page): Promise<string[]> {
  const requestedMints: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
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
  test('loads the homepage with a mint input in read-only mode', async ({ page }) => {
    await installFixtures(page);
    await page.goto('/');

    await expect(page.getByLabel('Solana mint address')).toBeVisible();
    await expect(page.getByText('Read-only mode')).toBeVisible();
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

  test('renders a genuine USDC Signal Card from a local fixture', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(USDC);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const card = page.locator('.result-card');
    await expect(card.getByText('Genuine signal')).toBeVisible();
    await expect(card.getByRole('heading', { name: /USD Coin/ })).toBeVisible();
    await expect(card.locator('.score-badge').getByText('100', { exact: true })).toBeVisible();
    await expect(card.getByText('Mint authority revoked')).toBeVisible();
    await expect(card.getByText('Freeze authority disabled')).toBeVisible();
    await expect(card.getByText('$1.00', { exact: true })).toBeVisible();
    await expect(card.getByText('Top-10 Holders (41.0%)')).toBeVisible();
    expect(requestedMints).toEqual([USDC]);
  });

  test('renders active-authority caution from a deterministic fixture', async ({ page }) => {
    const requestedMints = await installFixtures(page);
    await page.goto('/');

    await page.getByLabel('Solana mint address').fill(ACTIVE_AUTHORITY);
    await page.getByRole('button', { name: 'Inspect this mint' }).click();

    const card = page.locator('.result-card');
    await expect(card.getByText('Caution · active risk')).toBeVisible();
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
});
