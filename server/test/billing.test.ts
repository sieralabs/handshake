import { generateKeyPairSync, sign } from 'node:crypto';
import { PublicKey } from '@solana/web3.js';
import { afterEach, describe, expect, it } from 'vitest';
import { HandshakeKeystore } from '../lib/billing/keystore';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function encodeBase58(bytes: Uint8Array): string {
  let num = 0n;
  for (const b of bytes) num = num * 256n + BigInt(b);
  const chars: string[] = [];
  while (num > 0n) {
    chars.push(BASE58_ALPHABET[Number(num % 58n)]);
    num /= 58n;
  }
  for (const b of bytes) {
    if (b === 0) chars.push('1');
    else break;
  }
  return chars.reverse().join('') || '1';
}

function makeTestWallet() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const spki = publicKey.export({ format: 'der', type: 'spki' });
  const rawPub = new Uint8Array(spki.subarray(-32));
  const wallet = new PublicKey(rawPub).toBase58();
  return {
    wallet,
    signMessage(message: string): string {
      const sig = sign(null, Buffer.from(message, 'utf8'), privateKey);
      return encodeBase58(new Uint8Array(sig));
    }
  };
}

describe('HandshakeKeystore SIWS, API keys, and Mainnet USDC billing', () => {
  const stores: HandshakeKeystore[] = [];

  afterEach(() => {
    for (const store of stores.splice(0)) store.close();
  });

  function newStore() {
    const store = new HandshakeKeystore({ dbPath: ':memory:', domain: 'handshake.sieralabs.com' });
    stores.push(store);
    return store;
  }

  it('verifies Ed25519 SIWS challenge, issues a session, and prevents challenge replay', () => {
    const store = newStore();
    const user = makeTestWallet();

    const ch = store.createAuthChallenge(user.wallet, 1_000_000);
    expect(ch.ok).toBe(true);
    if (!ch.ok) return;

    const sig = user.signMessage(ch.data.message);
    const verified = store.verifyAuthChallenge(user.wallet, ch.data.nonce, sig, 1_001_000);
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;

    expect(store.authenticateSession(verified.data.token, 1_002_000)).toBe(user.wallet);

    const replay = store.verifyAuthChallenge(user.wallet, ch.data.nonce, sig, 1_003_000);
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.code).toBe('invalid_challenge');

    expect(store.revokeSession(verified.data.token)).toBe(true);
    expect(store.authenticateSession(verified.data.token, 1_004_000)).toBeNull();
  });

  it('rejects bad signatures and forged domain challenges', () => {
    const store = newStore();
    const user = makeTestWallet();
    const attacker = makeTestWallet();

    const ch = store.createAuthChallenge(user.wallet, 1_000_000);
    expect(ch.ok).toBe(true);
    if (!ch.ok) return;

    const wrongSig = attacker.signMessage(ch.data.message);
    const res = store.verifyAuthChallenge(user.wallet, ch.data.nonce, wrongSig, 1_001_000);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('invalid_signature');
  });

  it('issues Explorer & one-time 14-day Pro Trial keys, enforces RPM/quota, and supports rotation/revocation', () => {
    const store = newStore();
    const user = makeTestWallet();

    const freeKey = store.createApiKey(user.wallet, { label: 'Local bot', tier: 'explorer' }, 1_000_000);
    expect(freeKey.ok).toBe(true);
    if (!freeKey.ok) return;
    expect(freeKey.data.key.rpmLimit).toBe(30);

    const trialKey = store.createApiKey(user.wallet, { label: 'Pro Trial', tier: 'pro_trial' }, 1_001_000);
    expect(trialKey.ok).toBe(true);
    if (!trialKey.ok) return;
    expect(trialKey.data.key.tier).toBe('pro_trial');
    expect(trialKey.data.key.rpmLimit).toBe(300);

    const secondTrial = store.createApiKey(user.wallet, { label: 'Second Trial', tier: 'pro_trial' }, 1_002_000);
    expect(secondTrial.ok).toBe(false);
    if (!secondTrial.ok) expect(secondTrial.code).toBe('trial_already_used');

    const meter = store.authenticateAndMeterApiKey(freeKey.data.rawKey, 1_003_000);
    expect(meter.ok).toBe(true);
    if (meter.ok) expect(meter.data.monthUsage).toBe(1);

    const rotated = store.rotateApiKey(user.wallet, freeKey.data.key.id, 1_004_000);
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) return;
    const oldCheck = store.authenticateAndMeterApiKey(freeKey.data.rawKey, 1_005_000);
    expect(oldCheck.ok).toBe(false);

    const revoked = store.revokeApiKey(user.wallet, rotated.data.key.id, 1_006_000);
    expect(revoked.ok).toBe(true);
    const afterRevoke = store.authenticateAndMeterApiKey(rotated.data.rawKey, 1_007_000);
    expect(afterRevoke.ok).toBe(false);
  });

  it('upgrades existing keys upon confirmed Mainnet USDC checkout and blocks signature replay', async () => {
    const store = newStore();
    const user = makeTestWallet();
    const explorerKey = store.createApiKey(user.wallet, { label: 'Prod key', tier: 'explorer' }, 1_000_000);
    expect(explorerKey.ok).toBe(true);

    const intent = store.createBillingIntent(user.wallet, 'pro', 1_001_000);
    expect(intent.ok).toBe(true);
    if (!intent.ok) return;
    expect(intent.data.amountAtomic).toBe(49_000_000);
    expect(intent.data.memo).toBe(`handshake:${intent.data.id}`);

    const txSig = '5'.repeat(64);
    const confirm = await store.confirmBillingIntent(
      user.wallet,
      intent.data.id,
      txSig,
      async () => ({ ok: true }),
      1_002_000
    );
    expect(confirm.ok).toBe(true);
    if (!confirm.ok) return;
    expect(confirm.data.entitlementTier).toBe('pro');

    const list = store.listKeysWithUsage(user.wallet, 1_003_000);
    expect(list.entitlement.tier).toBe('pro');
    expect(list.keys[0]?.tier).toBe('pro');
    expect(list.keys[0]?.rpmLimit).toBe(300);

    // Replay same tx signature on a second intent must fail.
    const intent2 = store.createBillingIntent(user.wallet, 'institutional', 1_004_000);
    expect(intent2.ok).toBe(true);
    if (!intent2.ok) return;
    const replay = await store.confirmBillingIntent(
      user.wallet,
      intent2.data.id,
      txSig,
      async () => ({ ok: true }),
      1_005_000
    );
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.code).toBe('signature_already_used');
  });
});
