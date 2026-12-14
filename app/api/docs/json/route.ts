import { NextResponse } from 'next/server';
import { HANDSHAKE_OPENAPI_SPEC } from '../../../../lib/openapi';

export function GET() {
  return NextResponse.json(HANDSHAKE_OPENAPI_SPEC, {
    headers: { 'cache-control': 'public, max-age=300' }
  });
}
