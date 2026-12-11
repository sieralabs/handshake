import { NextResponse } from 'next/server';
import { apiError, readBoundedJson, requireAuthenticatedWallet } from '../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export function GET(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const overview = getSharedKeystore().listKeysWithUsage(auth.wallet);
  return NextResponse.json(overview, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');

  const result = getSharedKeystore().createApiKey(auth.wallet, {
    label: body.label,
    tier: body.tier
  });
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { status: 201, headers: { 'cache-control': 'no-store' } });
}

export async function DELETE(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const url = new URL(request.url);
  const queryId = url.searchParams.get('id')?.trim();
  const body = queryId ? null : await readBoundedJson(request);
  const keyId = queryId || (typeof body?.id === 'string' ? body.id.trim() : '');
  if (!keyId) return apiError(400, 'missing_key_id', 'API key id is required.');

  const result = getSharedKeystore().revokeApiKey(auth.wallet, keyId);
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { headers: { 'cache-control': 'no-store' } });
}
