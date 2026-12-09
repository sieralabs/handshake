import { NextResponse } from 'next/server';
import { buildSignalCard, createDefaultSignalProviders, isCanonicalSolanaMint } from '../../../../lib/signal-card';

export const runtime = 'nodejs';

const MAX_ACTIVE_LOOKUPS = 8;
const RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_RATE_LIMIT = 30;
let activeLookups = 0;
const clientRequests = new Map<string, number[]>();

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  if (!isCanonicalSolanaMint(mint)) {
    return NextResponse.json({ error: { code: 'invalid_mint', message: 'mint must be a canonical Solana public key.' } }, { status: 400 });
  }

  const client = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'anonymous';
  const configuredLimit = Number(process.env.SIGNAL_RATE_LIMIT_PER_MINUTE ?? DEFAULT_RATE_LIMIT);
  const limit = Number.isFinite(configuredLimit) && configuredLimit > 0 ? Math.floor(configuredLimit) : DEFAULT_RATE_LIMIT;
  const now = Date.now();
  const recent = (clientRequests.get(client) ?? []).filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= limit) {
    clientRequests.set(client, recent);
    const retryAfter = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000));
    return NextResponse.json(
      { error: { code: 'rate_limited', message: 'Too many verification requests. Please retry shortly.' } },
      { status: 429, headers: { 'retry-after': String(retryAfter) } }
    );
  }
  clientRequests.set(client, [...recent, now]);

  if (activeLookups >= MAX_ACTIVE_LOOKUPS) {
    return NextResponse.json(
      { error: { code: 'lookup_capacity', message: 'Verification capacity is temporarily full. Please retry shortly.' } },
      { status: 429, headers: { 'retry-after': '2' } }
    );
  }

  activeLookups += 1;
  try {
    const card = await buildSignalCard(mint, createDefaultSignalProviders(mint));
    return NextResponse.json(card, { status: card.status === 'error' ? 503 : 200 });
  } finally {
    activeLookups -= 1;
  }
}
