import { NextResponse } from 'next/server';
import { buildSignalCard, createDefaultSignalProviders, isCanonicalSolanaMint } from '../../../../lib/signal-card';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ mint: string }> }) {
  const { mint } = await context.params;
  if (!isCanonicalSolanaMint(mint)) {
    return NextResponse.json({ error: { code: 'invalid_mint', message: 'mint must be a canonical Solana public key.' } }, { status: 400 });
  }

  const card = await buildSignalCard(mint, createDefaultSignalProviders(mint));
  return NextResponse.json(card, { status: card.status === 'error' ? 503 : 200 });
}
