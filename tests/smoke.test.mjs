import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('frontend includes safe English token-verification language and presets', async () => {
  const page = await readFile(new URL('../app/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /Send/);
  assert.match(page, /Receive/);
  assert.match(page, /No blockchain lookup has run/);
  assert.match(page, /hello@sieralabs\.com/);
  assert.match(page, /github\.com\/sieralabs\/handshake/);
  assert.doesNotMatch(page, /Bahasa Indonesia/);
});

test('service interface has no fabricated chain result', async () => {
  const service = await readFile(new URL('../lib/handshake-service.ts', import.meta.url), 'utf8');
  assert.match(service, /verifyTokenAddress/);
  assert.match(service, /NotConfigured/);
});
