import { NextResponse } from 'next/server';
import { buildSignalCard, createDefaultSignalProviders, isCanonicalSolanaMint } from '../../../../lib/signal-card';

export const runtime = 'nodejs';

const MAX_ACTIVE_LOOKUPS = 8;
const RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_RATE_LIMIT = 30;
const MAX_CLIENT_BUCKETS = 10_000;
let activeLookups = 0;
const clientRequests = new Map<string, number[]>();

function pruneClientRequests(now: number): void {
  for (const [client, timestamps] of clientRequests) {
    const active = timestamps.filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);
    if (active.length === 0) clientRequests.delete(client);
    else clientRequests.set(client, active);
  }
  if (clientRequests.size > MAX_CLIENT_BUCKETS) {
    const oldest = [...clientRequests.entries()]
      .sort(([, left], [, right]) => (left.at(-1) ?? 0) - (right.at(-1) ?? 0))
      .slice(0, clientRequests.size - MAX_CLIENT_BUCKETS);
    for (const [client] of oldest) clientRequests.delete(client);
  }
}

function makeRoomForClient(client: string): void {
  if (clientRequests.has(client) || clientRequests.size < MAX_CLIENT_BUCKETS) return;
  const oldest = [...clientRequests.entries()]
    .sort(([, left], [, right]) => (left.at(-1) ?? 0) - (right.at(-1) ?? 0))[0];
  if (oldest && oldest[0] !== client) clientRequests.delete(oldest[0]);
}

export async function GET(request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  if (!isCanonicalSolanaMint(mint)) {
    return NextResponse.json({ error: { code: 'invalid_mint', message: 'mint must be a canonical Solana public key.' } }, { status: 400 });
  }

  const client = request.headers.get('x-real-ip')?.trim() || 'anonymous';
  const configuredLimit = Number(process.env.SIGNAL_RATE_LIMIT_PER_MINUTE ?? DEFAULT_RATE_LIMIT);
  const limit = Number.isFinite(configuredLimit) && configuredLimit > 0 ? Math.floor(configuredLimit) : DEFAULT_RATE_LIMIT;
  const now = Date.now();
  pruneClientRequests(now);
  const recent = (clientRequests.get(client) ?? []).filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000));
    return NextResponse.json(
      { error: { code: 'rate_limited', message: 'Too many verification requests. Please retry shortly.' } },
      { status: 429, headers: { 'retry-after': String(retryAfter) } }
    );
  }
  if (activeLookups >= MAX_ACTIVE_LOOKUPS) {
    return NextResponse.json(
      { error: { code: 'lookup_capacity', message: 'Verification capacity is temporarily full. Please retry shortly.' } },
      { status: 429, headers: { 'retry-after': '2' } }
    );
  }

  makeRoomForClient(client);
  clientRequests.set(client, [...recent, now]);
  activeLookups += 1;
  try {
    const card = await buildSignalCard(mint, createDefaultSignalProviders(mint));
    return NextResponse.json(card, { status: card.status === 'error' ? 503 : 200 });
  } finally {
    activeLookups -= 1;
  }
}
