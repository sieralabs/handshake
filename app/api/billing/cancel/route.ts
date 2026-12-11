import { NextResponse } from 'next/server';
import { apiError, readBoundedJson, requireAuthenticatedWallet } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');

  const intentId = typeof body.intentId === 'string' ? body.intentId.trim() : '';
  if (!intentId) return apiError(400, 'missing_intent_id', 'intentId is required.');

  const result = getSharedKeystore().cancelBillingIntent(auth.wallet, intentId);
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { headers: { 'cache-control': 'no-store' } });
}
