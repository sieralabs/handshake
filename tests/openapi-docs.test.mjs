import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('openapi spec and swagger route cover all implemented API endpoints cleanly', async () => {
  const openapiSrc = await readFile(path.join(ROOT_DIR, 'lib/openapi.ts'), 'utf8');
  const routeFiles = [
    '/api/health',
    '/api/signal/{mint}',
    '/api/auth/challenge',
    '/api/auth/verify',
    '/api/auth/session',
    '/api/keys',
    '/api/keys/rotate',
    '/api/billing/intent',
    '/api/billing/cancel',
    '/api/billing/confirm',
    '/api/docs',
    '/api/docs/json'
  ];

  for (const routePath of routeFiles) {
    assert.ok(openapiSrc.includes(`'${routePath}'`), `missing OpenAPI path ${routePath}`);
  }
  assert.match(openapiSrc, /SwaggerUIBundle/);
  assert.match(openapiSrc, /url: "\/api\/docs\/json"/);
  assert.match(openapiSrc, /ApiKeyBearerAuth/);
  assert.match(openapiSrc, /SessionBearerAuth/);
  assert.match(openapiSrc, /enum: \['explorer', 'pro_trial', 'pro', 'institutional'\]/);
  assert.doesNotMatch(openapiSrc, /\/v1\//);
});
