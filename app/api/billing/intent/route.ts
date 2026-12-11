import { NextResponse } from 'next/server';
import { apiError, readBoundedJson, requireAuthenticatedWallet } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');

  const tier = body.tier === 'pro' || body.tier === 'institutional' ? body.tier : null;
  if (!tier) return apiError(400, 'invalid_tier', 'Tier must be pro or institutional.');

  const result = getSharedKeystore().createBillingIntent(auth.wallet, tier);
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { status: 201, headers: { 'cache-control': 'no-store' } });
}
