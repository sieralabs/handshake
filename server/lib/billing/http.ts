import { NextResponse } from 'next/server';
import { getSharedKeystore } from './keystore';

export const SESSION_COOKIE_NAME = 'handshake_session';

const AUTH_WINDOW_MS = 60_000;
const AUTH_LIMIT_PER_MIN = 20;
const MAX_AUTH_CLIENTS = 5_000;
const authBuckets = new Map<string, number[]>();

export function checkAuthIpRateLimit(request: Request, now = Date.now()): NextResponse | null {
  for (const [client, timestamps] of authBuckets) {
    const active = timestamps.filter((ts) => now - ts < AUTH_WINDOW_MS);
    if (active.length === 0) authBuckets.delete(client);
    else authBuckets.set(client, active);
  }

  const client = request.headers.get('x-real-ip')?.trim() || 'anonymous';
  const recent = authBuckets.get(client) ?? [];
  if (recent.length >= AUTH_LIMIT_PER_MIN) {
    const retryAfter = Math.max(1, Math.ceil((AUTH_WINDOW_MS - (now - recent[0])) / 1000));
    return NextResponse.json(
      { error: { code: 'rate_limited', message: 'Too many authentication attempts. Please retry shortly.' } },
      { status: 429, headers: { 'retry-after': String(retryAfter) } }
    );
  }
  if (!authBuckets.has(client) && authBuckets.size >= MAX_AUTH_CLIENTS) {
    return NextResponse.json(
      { error: { code: 'rate_limit_capacity', message: 'Authentication capacity temporarily full. Please retry shortly.' } },
      { status: 429, headers: { 'retry-after': '60' } }
    );
  }
  authBuckets.set(client, [...recent, now]);
  return null;
}

export async function readBoundedJson(request: Request, maxBytes = 16_384): Promise<Record<string, unknown> | null> {
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return null;
  }

  let raw = '';
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => undefined);
            return null;
          }
          chunks.push(value);
        }
      }
    } catch {
      return null;
    }
    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    raw = new TextDecoder('utf-8', { fatal: false }).decode(merged);
  } else {
    raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > maxBytes) return null;
  }

  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function extractSessionToken(request: Request): string | null {
  const auth = request.headers.get('authorization')?.trim() ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    if (token.startsWith('hs_sess_')) return token;
  }
  const cookieHeader = request.headers.get('cookie') ?? '';
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    try {
      const value = decodeURIComponent(part.slice(eqIdx + 1).trim());
      if (value.startsWith('hs_sess_')) return value;
    } catch {
      return null;
    }
  }
  return null;
}

export function requireAuthenticatedWallet(request: Request): { wallet: string; token: string } | NextResponse {
  const token = extractSessionToken(request);
  const wallet = getSharedKeystore().authenticateSession(token);
  if (!token || !wallet) {
    return NextResponse.json(
      { error: { code: 'unauthorized', message: 'Valid wallet session required.' } },
      { status: 401 }
    );
  }
  return { wallet, token };
}

export function extractApiKey(request: Request): string | null {
  const headerKey = request.headers.get('x-api-key')?.trim();
  if (headerKey) return headerKey;
  const auth = request.headers.get('authorization')?.trim() ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    if (token && !token.startsWith('hs_sess_')) return token;
  }
  return null;
}

export function apiError(status: number, code: string, message: string, headers?: Record<string, string>): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}
