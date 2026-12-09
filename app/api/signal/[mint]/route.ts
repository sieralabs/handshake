import { NextResponse } from 'next/server';
import { buildSignalCard, createDefaultSignalProviders, isCanonicalSolanaMint } from '../../../../lib/signal-card';

export const runtime = 'nodejs';

const MAX_ACTIVE_LOOKUPS = 8;
let activeLookups = 0;

export async function GET(_request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  if (!isCanonicalSolanaMint(mint)) {
    return NextResponse.json({ error: { code: 'invalid_mint', message: 'mint must be a canonical Solana public key.' } }, { status: 400 });
  }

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
