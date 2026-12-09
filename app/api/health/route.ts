import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'handshake',
    version: process.env.npm_package_version ?? '0.1.0',
    timestamp: new Date().toISOString()
  });
}
