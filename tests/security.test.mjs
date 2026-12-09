import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrency,
  isCanonicalSolanaAddress,
  reasonAboutMint,
  redactSecrets,
  safeApiError,
} from '../lib/security.mjs';

const SYSTEM_ADDRESS = '11111111111111111111111111111111';
const LOOKALIKE = '11111111111111111111111111111112';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

const genuineAccount = {
  address: SYSTEM_ADDRESS,
  owner: TOKEN_PROGRAM,
  expectedTokenProgram: TOKEN_PROGRAM,
  executable: false,
  mintAuthorityRevoked: true,
};

test('accepts canonical Solana public keys and rejects malformed lookalikes', () => {
  assert.equal(isCanonicalSolanaAddress(SYSTEM_ADDRESS), true);
  assert.equal(isCanonicalSolanaAddress('0'.repeat(44)), false);
  assert.equal(isCanonicalSolanaAddress(`${SYSTEM_ADDRESS} `), false);
  assert.equal(isCanonicalSolanaAddress(''), false);
});

test('does not call a different but visually similar address genuine', () => {
  const result = reasonAboutMint({
    requestedAddress: LOOKALIKE,
    expectedMint: SYSTEM_ADDRESS,
    account: { ...genuineAccount, address: LOOKALIKE },
  });
  assert.equal(result.status, 'LookalikeRisk');
});

test('requires exact mint, trusted program, and revoked authority for genuine status', () => {
  assert.equal(reasonAboutMint({ requestedAddress: SYSTEM_ADDRESS, expectedMint: SYSTEM_ADDRESS, account: genuineAccount }).status, 'Genuine');
  assert.equal(reasonAboutMint({ requestedAddress: SYSTEM_ADDRESS, expectedMint: SYSTEM_ADDRESS, account: { ...genuineAccount, mintAuthorityRevoked: false } }).status, 'Unknown');
  assert.equal(reasonAboutMint({ requestedAddress: SYSTEM_ADDRESS, expectedMint: SYSTEM_ADDRESS, account: { ...genuineAccount, owner: LOOKALIKE } }).status, 'Unknown');
  assert.equal(reasonAboutMint({ requestedAddress: SYSTEM_ADDRESS, expectedMint: SYSTEM_ADDRESS, account: { ...genuineAccount, executable: true } }).status, 'Unknown');
});

test('formats finite currency values and avoids displaying invalid numeric input', () => {
  assert.equal(formatCurrency(1234.5), '$1,234.50');
  assert.equal(formatCurrency(Number.NaN), '—');
  assert.equal(formatCurrency(Number.POSITIVE_INFINITY), '—');
});

test('converts API failures to a stable non-sensitive user message', () => {
  const result = safeApiError(new Error('upstream failed with apiKey=fixture-secret-value'));
  assert.equal(result.status, 'ApiFailure');
  assert.equal(result.message, 'Verification is temporarily unavailable. Please try again.');
  assert.doesNotMatch(JSON.stringify(result), /fixture-secret-value/);
});

test('redacts secrets recursively before logs or UI exposure', () => {
  const safe = redactSecrets({
    authorization: 'Bearer fixture-token',
    nested: { privateKey: 'fixture-private-key', ok: 'visible' },
    list: [{ password: 'fixture-password' }],
  });
  assert.deepEqual(safe, {
    authorization: '[REDACTED]',
    nested: { privateKey: '[REDACTED]', ok: 'visible' },
    list: [{ password: '[REDACTED]' }],
  });
});
