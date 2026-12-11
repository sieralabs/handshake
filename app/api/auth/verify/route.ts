import { NextResponse } from 'next/server';
import { apiError, checkAuthIpRateLimit, readBoundedJson, SESSION_COOKIE_NAME } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const rateLimited = checkAuthIpRateLimit(request);
  if (rateLimited) return rateLimited;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');

  const wallet = typeof body.wallet === 'string' ? body.wallet.trim() : '';
  const nonce = typeof body.nonce === 'string' ? body.nonce.trim() : '';
  const signature = typeof body.signature === 'string' ? body.signature.trim() : '';

  const result = getSharedKeystore().verifyAuthChallenge(wallet, nonce, signature);
  if (!result.ok) return apiError(result.status, result.code, result.message);

  const response = NextResponse.json(
    { wallet: result.data.wallet, expiresAt: result.data.expiresAt },
    { headers: { 'cache-control': 'no-store' } }
  );
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: result.data.token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60
  });
  return response;
}
