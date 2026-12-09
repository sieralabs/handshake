import { describe, expect, it } from 'vitest';
import { getSolanaMintEvidence } from '../lib/intelligence/solana-evidence.js';

const mint = 'So11111111111111111111111111111111111111112';
const asset = { content: { metadata: { name: 'Wrapped SOL', symbol: 'SOL' } }, authorities: [{ address: 'Auth111111111111111111111111111111111111111' }], token_info: { supply: '1000000', decimals: 2, mint_authority: 'MintAuth1111111111111111111111111111111111111', freeze_authority: 'FreezeAuth11111111111111111111111111111111111' } };
function clientFor(responses: Record<string, unknown>) { return { get: async () => ({}), post: async (_path: string, body: { method: string }) => responses[body.method] } as never; }

describe('Solana mint evidence', () => {
  it('validates canonical mint and returns metadata, supply, authority, holder, and activity evidence', async () => {
    const result = await getSolanaMintEvidence(mint, { client: clientFor({ getAsset: { result: asset }, getTokenLargestAccounts: { result: { value: [{ address: 'Holder', amount: '500000' }, { address: 'Holder2', amount: '100000' }] } }, getSignaturesForAddress: { result: [{ blockTime: 1700000000, slot: 42 }] } }) });
    expect(result.ok).toBe(true);
    if (result.ok) { expect(result.data.mint).toBe(mint); expect(result.data.supply.value?.uiAmount).toBe(10000); expect(result.data.holderConcentration.value?.topHolderShare).toBe(0.5); expect(result.data.holderConcentration.value?.top10Share).toBe(0.6); expect(result.data.activity.value?.oldestObservedSlot).toBe(42); }
  });
  it('rejects invalid mint before calling the mock client', async () => { let called = false; await expect(getSolanaMintEvidence('not-an-address', { client: { post: async () => { called = true; return {}; }, get: async () => ({}) } as never })).rejects.toThrow('not a valid Solana mint address'); expect(called).toBe(false); });
  it('returns a structured upstream error without fabricating evidence', async () => { const result = await getSolanaMintEvidence(mint, { client: clientFor({ getAsset: { error: { code: -32000, message: 'rate limited' } }, getTokenLargestAccounts: { result: { value: [] } }, getSignaturesForAddress: { result: [] } }) }); expect(result).toMatchObject({ ok: false, error: { code: 'UPSTREAM_ERROR' } }); });
  it('marks absent fields unavailable and keeps null values', async () => { const result = await getSolanaMintEvidence(mint, { client: clientFor({ getAsset: { result: { content: {}, authorities: [] } }, getTokenLargestAccounts: { result: { value: [] } }, getSignaturesForAddress: { result: [] } }) }); expect(result.ok).toBe(true); if (result.ok) { expect(result.data.metadata.value).toEqual({ name: null, symbol: null, description: null }); expect(result.data.supply.status).toBe('unavailable'); expect(result.data.holderConcentration.status).toBe('unavailable'); expect(result.data.activity.status).toBe('unavailable'); } });
});
