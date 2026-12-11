import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function collectSources(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const contents = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      contents.push(...(await collectSources(full)));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      contents.push(await readFile(full, 'utf8'));
    }
  }
  return contents;
}

test('frontend includes safe English token-verification language and presets', async () => {
  const sources = [
    await readFile(path.join(ROOT_DIR, 'app/page.tsx'), 'utf8'),
    await readFile(path.join(ROOT_DIR, 'lib/handshake-content.ts'), 'utf8'),
    ...(await collectSources(path.join(ROOT_DIR, 'components')))
  ].join('\n');

  assert.match(sources, /Send/);
  assert.match(sources, /Receive/);
  assert.match(sources, /No blockchain lookup has run/);
  assert.match(sources, /hello@sieralabs\.com/);
  assert.match(sources, /github\.com\/sieralabs\/handshake/);
  assert.doesNotMatch(sources, /Bahasa Indonesia/);
});

test('service interface has no fabricated chain result', async () => {
  const service = await readFile(new URL('../lib/handshake-service.ts', import.meta.url), 'utf8');
  assert.match(service, /verifyTokenAddress/);
  assert.match(service, /NotConfigured/);
});
