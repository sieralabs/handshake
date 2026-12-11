import { NextResponse } from 'next/server';
import { apiError, readBoundedJson, requireAuthenticatedWallet } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');

  const keyId = typeof body.id === 'string' ? body.id.trim() : '';
  if (!keyId) return apiError(400, 'missing_key_id', 'API key id is required.');

  const result = getSharedKeystore().rotateApiKey(auth.wallet, keyId);
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { headers: { 'cache-control': 'no-store' } });
}
