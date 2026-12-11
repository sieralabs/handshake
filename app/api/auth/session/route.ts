import { NextResponse } from 'next/server';
import { extractSessionToken, SESSION_COOKIE_NAME } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';

export const runtime = 'nodejs';

export function GET(request: Request) {
  const token = extractSessionToken(request);
  const ks = getSharedKeystore();
  const wallet = ks.authenticateSession(token);
  if (!wallet) {
    return NextResponse.json({ authenticated: false, wallet: null }, { headers: { 'cache-control': 'no-store' } });
  }
  const entitlement = ks.getWalletEntitlement(wallet);
  return NextResponse.json(
    { authenticated: true, wallet, entitlement },
    { headers: { 'cache-control': 'no-store' } }
  );
}

export function DELETE(request: Request) {
  const token = extractSessionToken(request);
  getSharedKeystore().revokeSession(token);
  const response = NextResponse.json({ authenticated: false }, { headers: { 'cache-control': 'no-store' } });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0
  });
  return response;
}
