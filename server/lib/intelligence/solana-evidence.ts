import { heliusClient, type HttpClient } from '../api/client.js';
import { ApiError } from '../api/errors.js';
import { mintAddress } from '../api/validation.js';

interface RpcResponse<T> { result?: T; error?: { code?: number; message?: string } }
interface Asset { content?: { metadata?: { name?: string; symbol?: string; description?: string } }; authorities?: Array<{ address?: string; scopes?: string[] }>; token_info?: { supply?: number | string; decimals?: number; mint_authority?: string | null; freeze_authority?: string | null } }
interface LargestAccount { address?: string; amount?: string; decimals?: number }
interface Signature { blockTime?: number | null; slot?: number }
export type EvidenceStatus = 'available' | 'unavailable' | 'error';
export interface EvidenceField<T> { status: EvidenceStatus; value: T | null; reason?: string }
export interface SolanaMintEvidence {
  mint: string;
  observedAt: string;
  metadata: EvidenceField<{ name: string | null; symbol: string | null; description: string | null }>;
  supply: EvidenceField<{ raw: string; decimals: number | null; uiAmount: number | null }>;
  authorities: EvidenceField<{ addresses: string[]; mintAuthority: string | null | undefined; freezeAuthority: string | null | undefined }>;
  holderConcentration: EvidenceField<{ observedAccounts: number; topHolderShare: number | null; top10Share: number | null }>;
  activity: EvidenceField<{ firstObservedAt: string | null; oldestObservedSlot: number | null }>;
}
export type SolanaEvidenceResult = { ok: true; data: SolanaMintEvidence } | { ok: false; error: { code: string; message: string; status: number } };

const available = <T>(value: T): EvidenceField<T> => ({ status: 'available', value });
const unavailable = <T>(reason: string): EvidenceField<T> => ({ status: 'unavailable', value: null, reason });
function rpc<T>(client: HttpClient, method: string, params: unknown[] | Record<string, unknown>): Promise<T> {
  return client.post<RpcResponse<T>>('/', { jsonrpc: '2.0', id: `${method}-${Date.now()}`, method, params }).then((response) => {
    if (response.error) throw new ApiError('UPSTREAM_ERROR', response.error.message ?? `Helius ${method} failed`, 502);
    if (response.result === undefined || response.result === null) throw new ApiError('DATA_UNAVAILABLE', `Helius returned no result for ${method}`, 502);
    return response.result;
  });
}
function asRaw(value: number | string | undefined): string | null { return value === undefined ? null : String(value); }

export async function getSolanaMintEvidence(mint: string, options: { client?: HttpClient; now?: () => Date } = {}): Promise<SolanaEvidenceResult> {
  mintAddress(mint);
  const client = options.client ?? heliusClient();
  const now = options.now ?? (() => new Date());
  try {
    const [assetResult, largestResult, signaturesResult] = await Promise.allSettled([
      rpc<Asset>(client, 'getAsset', { id: mint, options: { showFungible: true } }),
      rpc<{ value: LargestAccount[] }>(client, 'getTokenLargestAccounts', [mint]),
      rpc<Signature[]>(client, 'getSignaturesForAddress', [mint, { limit: 100 }]),
    ]);
    if (assetResult.status === 'rejected') {
      const assetError = assetResult.reason instanceof ApiError ? assetResult.reason : new ApiError('UPSTREAM_UNAVAILABLE', 'Helius asset request failed', 502);
      return { ok: false, error: { code: assetError.code, message: assetError.message, status: assetError.status } };
    }
    const asset = assetResult.status === 'fulfilled' ? assetResult.value : undefined;
    const largest = largestResult.status === 'fulfilled' ? largestResult.value.value : undefined;
    const signatures = signaturesResult.status === 'fulfilled' ? signaturesResult.value : undefined;
    const tokenInfo = asset?.token_info;
    const rawSupply = asRaw(tokenInfo?.supply);
    const decimals = typeof tokenInfo?.decimals === 'number' ? tokenInfo.decimals : null;
    const uiAmount = rawSupply === null || decimals === null ? null : Number(rawSupply) / (10 ** decimals);
    const metadata = asset?.content?.metadata;
    const authorities = asset?.authorities?.map((item) => item.address).filter((address): address is string => Boolean(address)) ?? [];
    const mintAuthority = tokenInfo?.mint_authority;
    const freezeAuthority = tokenInfo?.freeze_authority;
    const amounts = largest?.map((account) => Number(account.amount)).filter(Number.isFinite) ?? [];
    const total = rawSupply === null ? null : Number(rawSupply);
    const shares = total && total > 0 ? amounts.map((amount) => amount / total) : [];
    const observed = signatures?.filter((item) => item.blockTime !== null && item.blockTime !== undefined) ?? [];
    const oldest = observed.reduce<Signature | undefined>((result, item) => !result || (item.blockTime ?? Infinity) < (result.blockTime ?? Infinity) ? item : result, undefined);
    return { ok: true, data: {
      mint, observedAt: now().toISOString(),
      metadata: asset ? available({ name: metadata?.name ?? null, symbol: metadata?.symbol ?? null, description: metadata?.description ?? null }) : unavailable('asset metadata was not returned'),
      supply: rawSupply !== null ? available({ raw: rawSupply, decimals, uiAmount: Number.isFinite(uiAmount) ? uiAmount : null }) : unavailable('token supply/decimals were not returned'),
      authorities: asset ? available({ addresses: authorities, mintAuthority, freezeAuthority }) : unavailable('asset authorities were not returned'),
      holderConcentration: largest && total && total > 0 ? available({ observedAccounts: amounts.length, topHolderShare: shares[0] ?? null, top10Share: shares.slice(0, 10).reduce((sum, share) => sum + share, 0) }) : unavailable('largest-account or total-supply data was not returned'),
      activity: signatures && signatures.length ? available({ firstObservedAt: oldest?.blockTime ? new Date(oldest.blockTime * 1000).toISOString() : null, oldestObservedSlot: oldest?.slot ?? null }) : unavailable('signature activity was not returned'),
    } };
  } catch (error) {
    const apiError = error instanceof ApiError ? error : new ApiError('UPSTREAM_UNAVAILABLE', 'Helius request failed', 502);
    return { ok: false, error: { code: apiError.code, message: apiError.message, status: apiError.status } };
  }
}
