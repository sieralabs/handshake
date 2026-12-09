import { ApiError } from './errors.js';
const SOLANA = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const CONTRACT = /^[A-Za-z0-9._:-]{2,128}$/;
export const MAX_LIMIT = 100;
export function positiveLimit(value: unknown, max = MAX_LIMIT): number { const n = value === undefined ? 25 : Number(value); if (!Number.isInteger(n) || n < 1 || n > max) throw new ApiError('INVALID_LIMIT', `limit must be an integer from 1 to ${max}`, 400); return n; }
export function solanaAddress(value: string, field = 'address'): string { if (!SOLANA.test(value)) throw new ApiError('INVALID_ADDRESS', `${field} is not a valid Solana address`, 400); return value; }
export function mintAddress(value: string): string { if (!MINT.test(value)) throw new ApiError('INVALID_MINT', 'mint is not a valid Solana mint address', 400); return value; }
export function contractId(value: string): string { if (!CONTRACT.test(value) || value.includes('..')) throw new ApiError('INVALID_CONTRACT', 'contract is invalid', 400); return value; }
export function currency(value = 'usd'): string { if (!/^[a-z]{3,5}$/.test(value)) throw new ApiError('INVALID_CURRENCY', 'currency must be a lowercase ISO-like code', 400); return value; }
export function dateRange(from?: number, to?: number): { from?: number; to?: number } { for (const n of [from, to]) if (n !== undefined && (!Number.isInteger(n) || n < 0)) throw new ApiError('INVALID_TIME_RANGE', 'timestamps must be non-negative integers', 400); if (from !== undefined && to !== undefined && from > to) throw new ApiError('INVALID_TIME_RANGE', 'from must not exceed to', 400); return { from, to }; }
export function assertServerSecret(name: string, value: string | undefined): string { if (!value || value.includes('your_') || value.includes('change_me')) throw new ApiError('MISSING_SERVER_SECRET', `${name} is not configured`, 500); return value; }
