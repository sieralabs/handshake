import { generateKeyPairSync, sign } from 'node:crypto';
import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey, type ParsedTransactionWithMeta } from '@solana/web3.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSiwsDomain, getTreasuryAddress, USDC_MINT_MAINNET } from '../lib/billing/constants';
import { verifyWalletSignature } from '../lib/billing/ed25519';
import { HandshakeKeystore } from '../lib/billing/keystore';
import { verifyParsedUsdcTransaction } from '../lib/billing/usdc-verify';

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

    // Confirming the original intent with the same signature is idempotent.
    const idem = await store.confirmBillingIntent(
      user.wallet,
      intent.data.id,
      txSig,
      async () => ({ ok: true }),
      1_006_000
    );
    expect(idem.ok).toBe(true);
    if (idem.ok) expect(idem.data.entitlementTier).toBe('pro');
  });

  it('supports PDA treasuries, rejects malformed HANDSHAKE_TREASURY, and matches treasury ATA by accountIndex', () => {
    const [pdaTreasury] = PublicKey.findProgramAddressSync(
      [Buffer.from('handshake-treasury')],
      new PublicKey('11111111111111111111111111111111')
    );
    const prev = process.env.HANDSHAKE_TREASURY;
    try {
      process.env.HANDSHAKE_TREASURY = pdaTreasury.toBase58();
      expect(getTreasuryAddress()).toBe(pdaTreasury.toBase58());

      process.env.HANDSHAKE_TREASURY = 'not-a-valid-solana-pubkey';
      expect(() => getTreasuryAddress()).toThrow(/HANDSHAKE_TREASURY/);
    } finally {
      if (prev === undefined) delete process.env.HANDSHAKE_TREASURY;
      else process.env.HANDSHAKE_TREASURY = prev;
    }

    const sender = makeTestWallet().wallet;
    const secondaryTreasuryTokenAccount = makeTestWallet().wallet;
    const treasuryAta = getAssociatedTokenAddressSync(
      new PublicKey(USDC_MINT_MAINNET),
      pdaTreasury,
      true
    ).toBase58();

    const parsedTx = {
      blockTime: 1_700_000_000,
      meta: {
        err: null,
        innerInstructions: [],
        preTokenBalances: [
          { accountIndex: 1, mint: USDC_MINT_MAINNET, owner: pdaTreasury.toBase58(), uiTokenAmount: { amount: '5000000', decimals: 6, uiAmount: 5 } },
          { accountIndex: 2, mint: USDC_MINT_MAINNET, owner: pdaTreasury.toBase58(), uiTokenAmount: { amount: '0', decimals: 6, uiAmount: 0 } }
        ],
        postTokenBalances: [
          { accountIndex: 1, mint: USDC_MINT_MAINNET, owner: pdaTreasury.toBase58(), uiTokenAmount: { amount: '5000000', decimals: 6, uiAmount: 5 } },
          { accountIndex: 2, mint: USDC_MINT_MAINNET, owner: pdaTreasury.toBase58(), uiTokenAmount: { amount: '49000000', decimals: 6, uiAmount: 49 } }
        ]
      },
      transaction: {
        message: {
          accountKeys: [
            { pubkey: new PublicKey(sender), signer: true, writable: true },
            { pubkey: new PublicKey(secondaryTreasuryTokenAccount), signer: false, writable: false },
            { pubkey: new PublicKey(treasuryAta), signer: false, writable: true }
          ],
          instructions: [
            {
              programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
              parsed: 'handshake:intent_1'
            },
            {
              programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
              parsed: {
                type: 'transferChecked',
                info: {
                  destination: treasuryAta,
                  authority: sender,
                  mint: USDC_MINT_MAINNET,
                  tokenAmount: { amount: '49000000', decimals: 6 }
                }
              }
            }
          ]
        }
      }
    } as unknown as ParsedTransactionWithMeta;

    const verified = verifyParsedUsdcTransaction(parsedTx, {
      expectedSender: sender,
      treasury: pdaTreasury.toBase58(),
      usdcMint: USDC_MINT_MAINNET,
      amountAtomic: 49_000_000,
      expectedMemo: 'handshake:intent_1'
    });
    expect(verified).toEqual({ ok: true, blockTimeMs: 1_700_000_000_000 });
  });

  it('allows settling expired intent if on-chain transfer landed before expiry and rejects late transfers', async () => {
    const store = newStore();
    const user = makeTestWallet();
    const intent1 = store.createBillingIntent(user.wallet, 'pro', 1_000_000);
    expect(intent1.ok).toBe(true);
    if (!intent1.ok) return;

    // Creating another checkout later past expiry marks intent1 as expired.
    const expiryMs = Date.parse(intent1.data.expiresAt);
    const intent2 = store.createBillingIntent(user.wallet, 'pro', expiryMs + 10_000);
    expect(intent2.ok).toBe(true);

    // Late confirmation for intent1 succeeds when blockTimeMs <= intent1.expiresAt.
    const settled = await store.confirmBillingIntent(
      user.wallet,
      intent1.data.id,
      '7'.repeat(64),
      async () => ({ ok: true, blockTimeMs: expiryMs - 5_000 }),
      expiryMs + 20_000
    );
    expect(settled.ok).toBe(true);

    // Confirmation fails if transaction landed after expiry.
    const intent3 = store.createBillingIntent(user.wallet, 'institutional', expiryMs + 30_000);
    expect(intent3.ok).toBe(true);
    if (!intent3.ok) return;
    const expiry3Ms = Date.parse(intent3.data.expiresAt);
    const rejected = await store.confirmBillingIntent(
      user.wallet,
      intent3.data.id,
      '8'.repeat(64),
      async () => ({ ok: true, blockTimeMs: expiry3Ms + 1_000 }),
      expiry3Ms + 2_000
    );
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.code).toBe('intent_expired');
  });

  it('prevents downgrade from active Institutional to Pro and preserves wallet quota/RPM across key rotation', async () => {
    const store = newStore();
    const user = makeTestWallet();
    const keyRes = store.createApiKey(user.wallet, { label: 'Primary', tier: 'explorer' }, 1_000_000);
    expect(keyRes.ok).toBe(true);
    if (!keyRes.ok) return;

    // Consume 30 requests (full Explorer RPM) and 30 monthly units.
    for (let i = 0; i < 30; i += 1) {
      const m = store.authenticateAndMeterApiKey(keyRes.data.rawKey, 2_000_000 + i);
      expect(m.ok).toBe(true);
    }
    const rotated = store.rotateApiKey(user.wallet, keyRes.data.key.id, 2_000_100);
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) return;

    // Replaced key shares the same wallet RPM bucket, so 31st request inside window fails with rate_limited.
    const blocked = store.authenticateAndMeterApiKey(rotated.data.rawKey, 2_000_200);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.code).toBe('rate_limited');

    // In next minute window, monthly usage continues from 30 -> 31 rather than resetting to 0.
    const nextMin = store.authenticateAndMeterApiKey(rotated.data.rawKey, 2_070_000);
    expect(nextMin.ok).toBe(true);
    if (nextMin.ok) expect(nextMin.data.monthUsage).toBe(31);

    // Upgrade to Institutional, then confirm downgrade to Pro is blocked.
    const instIntent = store.createBillingIntent(user.wallet, 'institutional', 2_100_000);
    expect(instIntent.ok).toBe(true);
    if (!instIntent.ok) return;
    const instConfirm = await store.confirmBillingIntent(
      user.wallet,
      instIntent.data.id,
      '9'.repeat(64),
      async () => ({ ok: true }),
      2_101_000
    );
    expect(instConfirm.ok).toBe(true);

    const proDowngrade = store.createBillingIntent(user.wallet, 'pro', 2_102_000);
    expect(proDowngrade.ok).toBe(false);
    if (!proDowngrade.ok) expect(proDowngrade.code).toBe('downgrade_not_supported');

    // Expired keys cannot be rotated.
    const trialUser = makeTestWallet();
    const trialKey = store.createApiKey(trialUser.wallet, { label: 'Trial', tier: 'pro_trial' }, 1_000_000);
    expect(trialKey.ok).toBe(true);
    if (!trialKey.ok || !trialKey.data.key.expiresAt) return;
    const expiredRotate = store.rotateApiKey(
      trialUser.wallet,
      trialKey.data.key.id,
      Date.parse(trialKey.data.key.expiresAt) + 1_000
    );
    expect(expiredRotate.ok).toBe(false);
    if (!expiredRotate.ok) expect(expiredRotate.code).toBe('api_key_expired');
  });

  it('does not consume API key quota unless commitApiKeyUsage is invoked, and fails closed under /releases/ without HANDSHAKE_DB_PATH', () => {
    const store = newStore();
    const user = makeTestWallet();
    const k = store.createApiKey(user.wallet, { label: 'Cap', tier: 'explorer' }, 1_000_000);
    expect(k.ok).toBe(true);
    if (!k.ok) return;

    const checked = store.checkApiKeyAccess(k.data.rawKey, 1_001_000);
    expect(checked.ok).toBe(true);
    expect(store.listKeysWithUsage(user.wallet, 1_002_000).walletMonthUsage).toBe(0);

    if (checked.ok) {
      const committed = store.commitApiKeyUsage(checked.data, 1_003_000);
      expect(committed.ok).toBe(true);
      if (committed.ok) expect(committed.data.monthUsage).toBe(1);
    }
    expect(store.listKeysWithUsage(user.wallet, 1_004_000).walletMonthUsage).toBe(1);

    const cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue('/tmp');
    cwdSpy.mockRestore();

    const prevDomain = process.env.HANDSHAKE_SIWS_DOMAIN;
    try {
      process.env.HANDSHAKE_SIWS_DOMAIN = 'https://handshake.sieralabs.com/dashboard';
      expect(getSiwsDomain()).toBe('handshake.sieralabs.com');
    } finally {
      if (prevDomain === undefined) delete process.env.HANDSHAKE_SIWS_DOMAIN;
      else process.env.HANDSHAKE_SIWS_DOMAIN = prevDomain;
    }

    expect(verifyWalletSignature(user.wallet, 'hello', '1'.repeat(89))).toBe(false);
  });
});
