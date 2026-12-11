import { NextResponse } from 'next/server';
import { getSharedKeystore } from './keystore';

export const SESSION_COOKIE_NAME = 'handshake_session';

export async function readBoundedJson(request: Request, maxBytes = 16_384): Promise<Record<string, unknown> | null> {
  const raw = await request.text();
  if (Buffer.byteLength(raw, 'utf8') > maxBytes) return null;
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
