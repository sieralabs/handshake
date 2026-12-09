export type Upstream = 'coingecko' | 'helius';
export class ApiError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 502, public readonly retryAfterMs?: number) { super(message); this.name = 'ApiError'; }
}
export function upstreamError(upstream: Upstream, status: number, retryAfter?: string | null): ApiError {
  const retryAfterMs = retryAfter ? Number(retryAfter) * 1000 : undefined;
  if (status === 401 || status === 403) return new ApiError('UPSTREAM_AUTH_FAILED', `${upstream} authentication failed`, 502);
  if (status === 429) return new ApiError('UPSTREAM_RATE_LIMITED', `${upstream} rate limit exceeded`, 429, retryAfterMs);
  return new ApiError('UPSTREAM_ERROR', `${upstream} returned HTTP ${status}`, 502);
}
