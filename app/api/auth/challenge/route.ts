import { NextResponse } from 'next/server';
import { apiError, checkAuthIpRateLimit, readBoundedJson } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const rateLimited = checkAuthIpRateLimit(request);
  if (rateLimited) return rateLimited;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');
  const wallet = typeof body.wallet === 'string' ? body.wallet.trim() : '';
  const result = getSharedKeystore().createAuthChallenge(wallet);
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { headers: { 'cache-control': 'no-store' } });
}
