import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  API_TIERS,
  getSiwsDomain,
  getTreasuryAddress,
  isCanonicalSolanaAddress,
  USDC_MINT_MAINNET,
  type ApiTierId
} from './constants';
import { verifyWalletSignature } from './ed25519';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INTENT_TTL_MS = 30 * 60 * 1000;
const MAX_ACTIVE_KEYS_PER_WALLET = 5;
const RPM_WINDOW_MS = 60_000;

export interface AuthChallenge {
  nonce: string;
  domain: string;
  message: string;
  expiresAt: string;
}

export interface WalletSession {
  token: string;
  wallet: string;
  expiresAt: string;
}

export interface ApiKeySummary {
  id: string;
  keyPrefix: string;
  label: string;
  tier: ApiTierId;
  rpmLimit: number;
  monthlyQuota: number;
  monthUsage: number;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface IssuedApiKey {
  rawKey: string;
  key: ApiKeySummary;
}

export interface BillingIntent {
  id: string;
  wallet: string;
  tier: 'pro' | 'institutional';
  amountAtomic: number;
  priceUsdc: number;
  usdcMint: string;
  treasury: string;
  memo: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  txSignature: string | null;
  createdAt: string;
  expiresAt: string;
  confirmedAt: string | null;
}

export type KeystoreResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; status: number };

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function monthKeyFor(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function sanitizeLabel(input: unknown): string {
  if (typeof input !== 'string') return 'Default key';
  const cleaned = input.trim().replace(/\s+/g, ' ').slice(0, 48);
  return cleaned || 'Default key';
}

export class HandshakeKeystore {
  private readonly db: DatabaseSync;
  private readonly domain: string;
  private readonly treasury: string;
  private readonly rpmBuckets = new Map<string, number[]>();

  constructor(options: { dbPath?: string; domain?: string; treasury?: string } = {}) {
    const resolvedPath = options.dbPath ?? process.env.HANDSHAKE_DB_PATH ?? path.join(process.cwd(), '.data', 'handshake.sqlite');
    if (resolvedPath !== ':memory:') {
      mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    this.db = new DatabaseSync(resolvedPath);
    this.domain = (options.domain ?? getSiwsDomain()).trim().toLowerCase();
    this.treasury = (options.treasury ?? getTreasuryAddress()).trim();
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS auth_challenges (
        nonce TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        domain TEXT NOT NULL,
        message TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        used INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS wallet_sessions (
        token_hash TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS wallet_entitlements (
        wallet TEXT PRIMARY KEY,
        tier TEXT NOT NULL,
        expires_at INTEGER,
        trial_used INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        label TEXT NOT NULL,
        tier TEXT NOT NULL,
        rpm_limit INTEGER NOT NULL,
        monthly_quota INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        expires_at INTEGER,
        revoked_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_api_keys_wallet ON api_keys(wallet);
      CREATE TABLE IF NOT EXISTS api_usage_monthly (
        key_id TEXT NOT NULL,
        month_key TEXT NOT NULL,
        requests INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (key_id, month_key)
      );
      CREATE TABLE IF NOT EXISTS billing_intents (
        id TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        tier TEXT NOT NULL,
        amount_atomic INTEGER NOT NULL,
        usdc_mint TEXT NOT NULL,
        treasury TEXT NOT NULL,
        memo TEXT NOT NULL,
        status TEXT NOT NULL,
        tx_signature TEXT UNIQUE,
        created_at TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        confirmed_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_billing_wallet ON billing_intents(wallet);
    `);
  }

  close(): void {
    this.db.close();
  }

  createAuthChallenge(wallet: string, nowMs = Date.now()): KeystoreResult<AuthChallenge> {
    if (!isCanonicalSolanaAddress(wallet)) {
      return { ok: false, code: 'invalid_wallet', message: 'A canonical Solana wallet address is required.', status: 400 };
    }
    const nonce = randomBytes(16).toString('hex');
    const issuedIso = new Date(nowMs).toISOString();
    const expiresMs = nowMs + CHALLENGE_TTL_MS;
    const message = [
      `${this.domain} wants you to sign in with your Solana account:`,
      wallet,
      '',
      'Sign in to Handshake Developer Console',
      `Domain: ${this.domain}`,
      `Nonce: ${nonce}`,
      `Issued At: ${issuedIso}`
    ].join('\n');

    this.db.prepare('DELETE FROM auth_challenges WHERE expires_at < ?').run(nowMs);
    this.db
      .prepare('INSERT INTO auth_challenges (nonce, wallet, domain, message, expires_at, used) VALUES (?, ?, ?, ?, ?, 0)')
      .run(nonce, wallet, this.domain, message, expiresMs);

    return {
      ok: true,
      data: { nonce, domain: this.domain, message, expiresAt: new Date(expiresMs).toISOString() }
    };
  }

  verifyAuthChallenge(
    wallet: string,
    nonce: string,
    signatureBase58: string,
    nowMs = Date.now()
  ): KeystoreResult<WalletSession> {
    if (!isCanonicalSolanaAddress(wallet) || !nonce || !signatureBase58) {
      return { ok: false, code: 'bad_request', message: 'wallet, nonce, and signature are required.', status: 400 };
    }

    const row = this.db
      .prepare('SELECT nonce, wallet, domain, message, expires_at, used FROM auth_challenges WHERE nonce = ? AND wallet = ?')
      .get(nonce.trim(), wallet) as
      | { nonce: string; wallet: string; domain: string; message: string; expires_at: number; used: number }
      | undefined;

    if (!row || row.used !== 0) {
      return { ok: false, code: 'invalid_challenge', message: 'Challenge not found or already used.', status: 401 };
    }
    if (
      row.domain !== this.domain ||
      !row.message.startsWith(`${this.domain} wants you to sign in with your Solana account:\n`) ||
      !row.message.split('\n').includes(`Domain: ${this.domain}`)
    ) {
      return { ok: false, code: 'invalid_challenge', message: 'Challenge domain mismatch.', status: 401 };
    }
    if (nowMs > row.expires_at) {
      return { ok: false, code: 'expired_challenge', message: 'Sign-in challenge expired. Request a new one.', status: 401 };
    }
    if (!verifyWalletSignature(wallet, row.message, signatureBase58)) {
      return { ok: false, code: 'invalid_signature', message: 'Wallet signature verification failed.', status: 401 };
    }

    const token = `hs_sess_${randomBytes(24).toString('base64url')}`;
    const tokenHash = sha256Hex(token);
    const expiresMs = nowMs + SESSION_TTL_MS;
    const nowIso = new Date(nowMs).toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const updated = this.db
        .prepare('UPDATE auth_challenges SET used = 1 WHERE nonce = ? AND wallet = ? AND used = 0')
        .run(row.nonce, wallet);
      if (Number(updated.changes) !== 1) {
        this.db.exec('ROLLBACK');
        return { ok: false, code: 'invalid_challenge', message: 'Challenge already used.', status: 401 };
      }
      this.db.prepare('DELETE FROM wallet_sessions WHERE expires_at < ?').run(nowMs);
      this.db
        .prepare('INSERT INTO wallet_sessions (token_hash, wallet, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .run(tokenHash, wallet, nowIso, expiresMs);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return {
      ok: true,
      data: { token, wallet, expiresAt: new Date(expiresMs).toISOString() }
    };
  }

  authenticateSession(rawToken: string | null | undefined, nowMs = Date.now()): string | null {
    if (!rawToken || typeof rawToken !== 'string') return null;
    const tokenHash = sha256Hex(rawToken.trim());
    const row = this.db
      .prepare('SELECT wallet, expires_at FROM wallet_sessions WHERE token_hash = ?')
      .get(tokenHash) as { wallet: string; expires_at: number } | undefined;
    if (!row || nowMs > row.expires_at) return null;
    return row.wallet;
  }

  revokeSession(rawToken: string | null | undefined): boolean {
    if (!rawToken || typeof rawToken !== 'string') return false;
    const res = this.db.prepare('DELETE FROM wallet_sessions WHERE token_hash = ?').run(sha256Hex(rawToken.trim()));
    return Number(res.changes) > 0;
  }

  getWalletEntitlement(wallet: string, nowMs = Date.now()): {
    tier: ApiTierId;
    expiresAt: string | null;
    trialUsed: boolean;
  } {
    const row = this.db
      .prepare('SELECT tier, expires_at, trial_used FROM wallet_entitlements WHERE wallet = ?')
      .get(wallet) as { tier: ApiTierId; expires_at: number | null; trial_used: number } | undefined;
    if (!row) {
      return { tier: 'explorer', expiresAt: null, trialUsed: false };
    }
    const active = row.expires_at === null || row.expires_at > nowMs;
    return {
      tier: active ? row.tier : 'explorer',
      expiresAt: active && row.expires_at !== null ? new Date(row.expires_at).toISOString() : null,
      trialUsed: row.trial_used === 1
    };
  }

  createApiKey(
    wallet: string,
    options: { label?: unknown; tier?: unknown },
    nowMs = Date.now()
  ): KeystoreResult<IssuedApiKey> {
    if (!isCanonicalSolanaAddress(wallet)) {
      return { ok: false, code: 'invalid_wallet', message: 'Invalid wallet address.', status: 400 };
    }
    const requestedTier = typeof options.tier === 'string' ? options.tier.trim() : '';
    const entitlement = this.getWalletEntitlement(wallet, nowMs);

    let effectiveTier: ApiTierId = entitlement.tier;
    let expiresAtMs: number | null = entitlement.expiresAt ? Date.parse(entitlement.expiresAt) : null;

    if (requestedTier === 'pro_trial') {
      if (entitlement.trialUsed) {
        return {
          ok: false,
          code: 'trial_already_used',
          message: 'The 14-day Pro trial has already been claimed for this wallet.',
          status: 409
        };
      }
      if (entitlement.tier === 'pro' || entitlement.tier === 'institutional') {
        return {
          ok: false,
          code: 'already_upgraded',
          message: `Wallet already holds an active ${API_TIERS[entitlement.tier].name} plan.`,
          status: 409
        };
      }
      effectiveTier = 'pro_trial';
      expiresAtMs = nowMs + (API_TIERS.pro_trial.durationDays ?? 14) * 24 * 60 * 60 * 1000;
    } else if (requestedTier === 'pro' || requestedTier === 'institutional') {
      if (entitlement.tier !== requestedTier && !(entitlement.tier === 'institutional' && requestedTier === 'pro')) {
        return {
          ok: false,
          code: 'payment_required',
          message: `Activate ${API_TIERS[requestedTier].name} via Mainnet USDC billing before issuing a paid tier key.`,
          status: 402
        };
      }
    } else if (requestedTier && requestedTier !== 'explorer') {
      return { ok: false, code: 'invalid_tier', message: 'Unsupported tier requested.', status: 400 };
    }

    const activeCountRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM api_keys WHERE wallet = ? AND revoked_at IS NULL')
      .get(wallet) as { cnt: number };
    if (activeCountRow.cnt >= MAX_ACTIVE_KEYS_PER_WALLET) {
      return {
        ok: false,
        code: 'key_limit_reached',
        message: `Maximum ${MAX_ACTIVE_KEYS_PER_WALLET} active API keys per wallet. Revoke an unused key first.`,
        status: 409
      };
    }

    const spec = API_TIERS[effectiveTier];
    const id = `key_${randomBytes(10).toString('hex')}`;
    const rawKey = `hs_live_${randomBytes(24).toString('base64url')}`;
    const keyPrefix = rawKey.slice(0, 14);
    const keyHash = sha256Hex(rawKey);
    const label = sanitizeLabel(options.label);
    const nowIso = new Date(nowMs).toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      if (effectiveTier === 'pro_trial') {
        this.db
          .prepare(
            `INSERT INTO wallet_entitlements (wallet, tier, expires_at, trial_used, updated_at)
             VALUES (?, 'pro_trial', ?, 1, ?)
             ON CONFLICT(wallet) DO UPDATE SET tier = 'pro_trial', expires_at = excluded.expires_at, trial_used = 1, updated_at = excluded.updated_at`
          )
          .run(wallet, expiresAtMs, nowIso);
      }
      this.db
        .prepare(
          `INSERT INTO api_keys (id, wallet, key_prefix, key_hash, label, tier, rpm_limit, monthly_quota, created_at, expires_at, revoked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
        )
        .run(id, wallet, keyPrefix, keyHash, label, effectiveTier, spec.rpmLimit, spec.monthlyQuota, nowIso, expiresAtMs);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return {
      ok: true,
      data: {
        rawKey,
        key: {
          id,
          keyPrefix,
          label,
          tier: effectiveTier,
          rpmLimit: spec.rpmLimit,
          monthlyQuota: spec.monthlyQuota,
          monthUsage: 0,
          createdAt: nowIso,
          expiresAt: expiresAtMs !== null ? new Date(expiresAtMs).toISOString() : null,
          revokedAt: null
        }
      }
    };
  }

  listKeysWithUsage(wallet: string, nowMs = Date.now()): {
    entitlement: { tier: ApiTierId; expiresAt: string | null; trialUsed: boolean };
    monthKey: string;
    keys: ApiKeySummary[];
  } {
    const mKey = monthKeyFor(nowMs);
    const entitlement = this.getWalletEntitlement(wallet, nowMs);
    const rows = this.db
      .prepare(
        `SELECT k.id, k.key_prefix, k.label, k.tier, k.rpm_limit, k.monthly_quota, k.created_at, k.expires_at, k.revoked_at,
                COALESCE(u.requests, 0) AS month_usage
         FROM api_keys k
         LEFT JOIN api_usage_monthly u ON u.key_id = k.id AND u.month_key = ?
         WHERE k.wallet = ?
         ORDER BY k.created_at DESC`
      )
      .all(mKey, wallet) as Array<{
      id: string;
      key_prefix: string;
      label: string;
      tier: ApiTierId;
      rpm_limit: number;
      monthly_quota: number;
      created_at: string;
      expires_at: number | null;
      revoked_at: string | null;
      month_usage: number;
    }>;

    return {
      entitlement,
      monthKey: mKey,
      keys: rows.map((row) => ({
        id: row.id,
        keyPrefix: row.key_prefix,
        label: row.label,
        tier: row.tier,
        rpmLimit: row.rpm_limit,
        monthlyQuota: row.monthly_quota,
        monthUsage: row.month_usage,
        createdAt: row.created_at,
        expiresAt: row.expires_at !== null ? new Date(row.expires_at).toISOString() : null,
        revokedAt: row.revoked_at
      }))
    };
  }

  revokeApiKey(wallet: string, keyId: string, nowMs = Date.now()): KeystoreResult<{ id: string; revokedAt: string }> {
    const nowIso = new Date(nowMs).toISOString();
    const res = this.db
      .prepare('UPDATE api_keys SET revoked_at = ? WHERE id = ? AND wallet = ? AND revoked_at IS NULL')
      .run(nowIso, keyId.trim(), wallet);
    if (Number(res.changes) === 0) {
      return { ok: false, code: 'key_not_found', message: 'Active API key not found for this wallet.', status: 404 };
    }
    return { ok: true, data: { id: keyId.trim(), revokedAt: nowIso } };
  }

  rotateApiKey(wallet: string, keyId: string, nowMs = Date.now()): KeystoreResult<IssuedApiKey> {
    const existing = this.db
      .prepare('SELECT id, label, tier, rpm_limit, monthly_quota, expires_at FROM api_keys WHERE id = ? AND wallet = ? AND revoked_at IS NULL')
      .get(keyId.trim(), wallet) as
      | { id: string; label: string; tier: ApiTierId; rpm_limit: number; monthly_quota: number; expires_at: number | null }
      | undefined;

    if (!existing) {
      return { ok: false, code: 'key_not_found', message: 'Active API key not found for this wallet.', status: 404 };
    }

    const newId = `key_${randomBytes(10).toString('hex')}`;
    const rawKey = `hs_live_${randomBytes(24).toString('base64url')}`;
    const keyPrefix = rawKey.slice(0, 14);
    const keyHash = sha256Hex(rawKey);
    const nowIso = new Date(nowMs).toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const revoked = this.db
        .prepare('UPDATE api_keys SET revoked_at = ? WHERE id = ? AND wallet = ? AND revoked_at IS NULL')
        .run(nowIso, existing.id, wallet);
      if (Number(revoked.changes) !== 1) {
        this.db.exec('ROLLBACK');
        return { ok: false, code: 'key_not_found', message: 'Active API key not found for this wallet.', status: 404 };
      }
      this.db
        .prepare(
          `INSERT INTO api_keys (id, wallet, key_prefix, key_hash, label, tier, rpm_limit, monthly_quota, created_at, expires_at, revoked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
        )
        .run(
          newId,
          wallet,
          keyPrefix,
          keyHash,
          existing.label,
          existing.tier,
          existing.rpm_limit,
          existing.monthly_quota,
          nowIso,
          existing.expires_at
        );
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return {
      ok: true,
      data: {
        rawKey,
        key: {
          id: newId,
          keyPrefix,
          label: existing.label,
          tier: existing.tier,
          rpmLimit: existing.rpm_limit,
          monthlyQuota: existing.monthly_quota,
          monthUsage: 0,
          createdAt: nowIso,
          expiresAt: existing.expires_at !== null ? new Date(existing.expires_at).toISOString() : null,
          revokedAt: null
        }
      }
    };
  }

  authenticateAndMeterApiKey(
    rawKey: string,
    nowMs = Date.now()
  ): KeystoreResult<{ keyId: string; wallet: string; tier: ApiTierId; rpmLimit: number; monthUsage: number; monthlyQuota: number }> {
    const trimmed = rawKey.trim();
    if (!trimmed.startsWith('hs_live_') || trimmed.length < 24) {
      return { ok: false, code: 'invalid_api_key', message: 'Invalid API key.', status: 401 };
    }
    const row = this.db
      .prepare('SELECT id, wallet, tier, rpm_limit, monthly_quota, expires_at, revoked_at FROM api_keys WHERE key_hash = ?')
      .get(sha256Hex(trimmed)) as
      | {
          id: string;
          wallet: string;
          tier: ApiTierId;
          rpm_limit: number;
          monthly_quota: number;
          expires_at: number | null;
          revoked_at: string | null;
        }
      | undefined;

    if (!row || row.revoked_at !== null) {
      return { ok: false, code: 'invalid_api_key', message: 'API key is invalid or revoked.', status: 401 };
    }
    if (row.expires_at !== null && nowMs > row.expires_at) {
      return { ok: false, code: 'api_key_expired', message: 'API key term has expired.', status: 403 };
    }

    const recent = (this.rpmBuckets.get(row.id) ?? []).filter((ts) => nowMs - ts < RPM_WINDOW_MS);
    if (recent.length >= row.rpm_limit) {
      return {
        ok: false,
        code: 'rate_limited',
        message: `Key rate limit (${row.rpm_limit} requests/min) exceeded.`,
        status: 429
      };
    }

    const mKey = monthKeyFor(nowMs);
    this.db.exec('BEGIN IMMEDIATE');
    let nextUsage = 0;
    try {
      const current = this.db
        .prepare('SELECT requests FROM api_usage_monthly WHERE key_id = ? AND month_key = ?')
        .get(row.id, mKey) as { requests: number } | undefined;
      const prevRequests = current?.requests ?? 0;
      if (prevRequests >= row.monthly_quota) {
        this.db.exec('ROLLBACK');
        return {
          ok: false,
          code: 'monthly_quota_exceeded',
          message: `Monthly lookup quota (${row.monthly_quota.toLocaleString('en-US')}) exceeded.`,
          status: 429
        };
      }
      this.db
        .prepare(
          `INSERT INTO api_usage_monthly (key_id, month_key, requests) VALUES (?, ?, 1)
           ON CONFLICT(key_id, month_key) DO UPDATE SET requests = requests + 1`
        )
        .run(row.id, mKey);
      nextUsage = prevRequests + 1;
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    this.rpmBuckets.set(row.id, [...recent, nowMs]);
    return {
      ok: true,
      data: {
        keyId: row.id,
        wallet: row.wallet,
        tier: row.tier,
        rpmLimit: row.rpm_limit,
        monthUsage: nextUsage,
        monthlyQuota: row.monthly_quota
      }
    };
  }

  createBillingIntent(wallet: string, tier: 'pro' | 'institutional', nowMs = Date.now()): KeystoreResult<BillingIntent> {
    if (!isCanonicalSolanaAddress(wallet)) {
      return { ok: false, code: 'invalid_wallet', message: 'Invalid wallet address.', status: 400 };
    }
    if (tier !== 'pro' && tier !== 'institutional') {
      return { ok: false, code: 'invalid_tier', message: 'Billing tier must be pro or institutional.', status: 400 };
    }
    const spec = API_TIERS[tier];
    const id = randomBytes(12).toString('hex');
    const memo = `handshake:${id}`;
    const nowIso = new Date(nowMs).toISOString();
    const expiresMs = nowMs + INTENT_TTL_MS;

    this.db
      .prepare("UPDATE billing_intents SET status = 'expired' WHERE wallet = ? AND status = 'pending' AND expires_at < ?")
      .run(wallet, nowMs);

    this.db
      .prepare(
        `INSERT INTO billing_intents (id, wallet, tier, amount_atomic, usdc_mint, treasury, memo, status, tx_signature, created_at, expires_at, confirmed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?, NULL)`
      )
      .run(id, wallet, tier, spec.amountAtomic, USDC_MINT_MAINNET, this.treasury, memo, nowIso, expiresMs);

    return {
      ok: true,
      data: {
        id,
        wallet,
        tier,
        amountAtomic: spec.amountAtomic,
        priceUsdc: spec.priceUsdc,
        usdcMint: USDC_MINT_MAINNET,
        treasury: this.treasury,
        memo,
        status: 'pending',
        txSignature: null,
        createdAt: nowIso,
        expiresAt: new Date(expiresMs).toISOString(),
        confirmedAt: null
      }
    };
  }

  cancelBillingIntent(wallet: string, intentId: string): KeystoreResult<{ id: string; status: 'cancelled' }> {
    const res = this.db
      .prepare("UPDATE billing_intents SET status = 'cancelled' WHERE id = ? AND wallet = ? AND status = 'pending' AND tx_signature IS NULL")
      .run(intentId.trim(), wallet);
    if (Number(res.changes) === 0) {
      return { ok: false, code: 'intent_not_cancellable', message: 'Pending billing intent not found.', status: 404 };
    }
    return { ok: true, data: { id: intentId.trim(), status: 'cancelled' } };
  }

  async confirmBillingIntent(
    wallet: string,
    intentId: string,
    txSignature: string,
    verifier: (params: {
      signature: string;
      expectedSender: string;
      treasury: string;
      usdcMint: string;
      amountAtomic: number;
      expectedMemo: string;
    }) => Promise<{ ok: true } | { ok: false; code: string; message: string }>,
    nowMs = Date.now()
  ): Promise<KeystoreResult<{ intent: BillingIntent; entitlementTier: ApiTierId; expiresAt: string }>> {
    const sig = txSignature.trim();
    if (sig.length < 40 || sig.length > 100) {
      return { ok: false, code: 'bad_signature', message: 'Invalid transaction signature.', status: 400 };
    }

    const row = this.db
      .prepare('SELECT * FROM billing_intents WHERE id = ? AND wallet = ?')
      .get(intentId.trim(), wallet) as
      | {
          id: string;
          wallet: string;
          tier: 'pro' | 'institutional';
          amount_atomic: number;
          usdc_mint: string;
          treasury: string;
          memo: string;
          status: 'pending' | 'confirmed' | 'cancelled' | 'expired';
          tx_signature: string | null;
          created_at: string;
          expires_at: number;
          confirmed_at: string | null;
        }
      | undefined;

    if (!row) {
      return { ok: false, code: 'unknown_intent', message: 'Billing intent not found.', status: 404 };
    }
    if (row.status === 'confirmed') {
      return { ok: false, code: 'already_confirmed', message: 'This checkout intent was already confirmed.', status: 409 };
    }
    if (row.status !== 'pending' || nowMs > row.expires_at) {
      return { ok: false, code: 'intent_expired', message: 'Billing intent is expired or cancelled.', status: 409 };
    }
    const replay = this.db.prepare('SELECT id FROM billing_intents WHERE tx_signature = ?').get(sig) as { id: string } | undefined;
    if (replay) {
      return { ok: false, code: 'signature_already_used', message: 'Transaction signature already applied.', status: 409 };
    }

    const verified = await verifier({
      signature: sig,
      expectedSender: wallet,
      treasury: row.treasury,
      usdcMint: row.usdc_mint,
      amountAtomic: row.amount_atomic,
      expectedMemo: row.memo
    });
    if (!verified.ok) {
      return { ok: false, code: verified.code, message: verified.message, status: 422 };
    }

    const confirmMs = Date.now();
    const confirmIso = new Date(confirmMs).toISOString();
    const spec = API_TIERS[row.tier];
    const currentEntitlement = this.getWalletEntitlement(wallet, confirmMs);
    const baseTimeMs =
      currentEntitlement.tier === row.tier && currentEntitlement.expiresAt
        ? Math.max(confirmMs, Date.parse(currentEntitlement.expiresAt))
        : confirmMs;
    const nextExpiresMs = baseTimeMs + (spec.durationDays ?? 30) * 24 * 60 * 60 * 1000;
    const nextExpiresIso = new Date(nextExpiresMs).toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const replayInside = this.db.prepare('SELECT id FROM billing_intents WHERE tx_signature = ?').get(sig) as { id: string } | undefined;
      if (replayInside) {
        this.db.exec('ROLLBACK');
        return { ok: false, code: 'signature_already_used', message: 'Transaction signature already applied.', status: 409 };
      }
      const updated = this.db
        .prepare("UPDATE billing_intents SET status = 'confirmed', tx_signature = ?, confirmed_at = ? WHERE id = ? AND wallet = ? AND status = 'pending'")
        .run(sig, confirmIso, row.id, wallet);
      if (Number(updated.changes) !== 1) {
        this.db.exec('ROLLBACK');
        return { ok: false, code: 'intent_race_conflict', message: 'Billing intent state changed concurrently.', status: 409 };
      }

      this.db
        .prepare(
          `INSERT INTO wallet_entitlements (wallet, tier, expires_at, trial_used, updated_at)
           VALUES (?, ?, ?, 1, ?)
           ON CONFLICT(wallet) DO UPDATE SET tier = excluded.tier, expires_at = excluded.expires_at, updated_at = excluded.updated_at`
        )
        .run(wallet, row.tier, nextExpiresMs, confirmIso);

      this.db
        .prepare('UPDATE api_keys SET tier = ?, rpm_limit = ?, monthly_quota = ?, expires_at = ? WHERE wallet = ? AND revoked_at IS NULL')
        .run(row.tier, spec.rpmLimit, spec.monthlyQuota, nextExpiresMs, wallet);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return {
      ok: true,
      data: {
        intent: {
          id: row.id,
          wallet,
          tier: row.tier,
          amountAtomic: row.amount_atomic,
          priceUsdc: spec.priceUsdc,
          usdcMint: row.usdc_mint,
          treasury: row.treasury,
          memo: row.memo,
          status: 'confirmed',
          txSignature: sig,
          createdAt: row.created_at,
          expiresAt: new Date(row.expires_at).toISOString(),
          confirmedAt: confirmIso
        },
        entitlementTier: row.tier,
        expiresAt: nextExpiresIso
      }
    };
  }
}

let sharedKeystore: HandshakeKeystore | null = null;
export function getSharedKeystore(): HandshakeKeystore {
  if (!sharedKeystore) sharedKeystore = new HandshakeKeystore();
  return sharedKeystore;
}
