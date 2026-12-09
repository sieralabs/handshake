import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('frontend includes safe token-verification language and bilingual controls', async () => {
  const page = await readFile(new URL('../app/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /Send/);
  assert.match(page, /Receive/);
  assert.match(page, /Bahasa Indonesia/);
  assert.match(page, /No blockchain lookup has run/);
  assert.match(page, /poisoned/i);
});

test('service interface has no fabricated chain result', async () => {
  const service = await readFile(new URL('../lib/handshake-service.ts', import.meta.url), 'utf8');
  assert.match(service, /verifyTokenAddress/);
  assert.match(service, /NotConfigured/);
});
