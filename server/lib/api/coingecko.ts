import { normalizeData } from './normalize.js';
import { coingeckoClient, type HttpClient } from './client.js';
import { contractId, currency, dateRange, mintAddress, positiveLimit, solanaAddress } from './validation.js';
export interface Transfer { tx_hash?: string; from_address?: string; to_address?: string; token_address?: string; amount?: string | number; timestamp?: number; [key:string]: unknown }
export interface Balance { token_address?: string; balance?: string | number; value_usd?: number; [key:string]: unknown }
export interface TokenInfo { id?: string; name?: string; symbol?: string; address?: string; decimals?: number; image?: string; attributes?: { coingecko_coin_id?: string; [key: string]: unknown }; [key:string]: unknown }
export interface Pool { address?: string; name?: string; base_token_price_usd?: string; quote_token_price_usd?: string; [key:string]: unknown }
export interface MarketChart { prices: Array<[number, number]>; market_caps?: Array<[number, number]>; total_volumes?: Array<[number, number]> }
export type FiatPrice = Record<string, Record<string, number>>;
const c = (client?: HttpClient) => client ?? coingeckoClient();
export function transfers(address: string, opts: {limit?:unknown; before?:string; client?:HttpClient} = {}) { solanaAddress(address); return c(opts.client).get<Transfer[] | {data: Transfer[]}>('onchain/networks/solana/wallets/' + address + '/transfers', {limit: positiveLimit(opts.limit), before: opts.before}).then(normalizeData); }
export function balances(address: string, opts: {limit?:unknown; client?:HttpClient} = {}) { solanaAddress(address); return c(opts.client).get<Balance[] | {data: Balance[]}>('onchain/networks/solana/wallets/' + address + '/balances', {limit: positiveLimit(opts.limit)}); }
export function genuineMintContract(mint: string, client?:HttpClient) { mintAddress(mint); return c(client).get<TokenInfo | {data: TokenInfo}>('onchain/networks/solana/tokens/' + mint).then(normalizeData); }
export function tokenInfo(contract: string, client?:HttpClient) { contractId(contract); return c(client).get<{data: TokenInfo}>('coins/' + encodeURIComponent(contract)); }
export function pools(mint: string, opts: {limit?:unknown; client?:HttpClient} = {}) { mintAddress(mint); return c(opts.client).get<Pool[] | {data: Pool[]}>('onchain/networks/solana/tokens/' + mint + '/pools', {page: 1, per_page: positiveLimit(opts.limit)}).then(normalizeData); }
export function fiatPrice(ids: string[], vs = 'usd', client?:HttpClient) { if (!ids.length || ids.length > 100) throw new Error('ids must contain 1 to 100 assets'); const selectedCurrency = currency(vs); return c(client).get<FiatPrice>('simple/price', {ids: ids.join(','), vs_currencies: selectedCurrency}); }
export function historicalMarketChart(id: string, from?:number, to?:number, client?:HttpClient) { contractId(id); const defaultTo = Math.floor(Date.now() / 1000); const resolvedTo = to ?? defaultTo; const resolvedFrom = from ?? resolvedTo - 30 * 24 * 60 * 60; const range = dateRange(resolvedFrom, resolvedTo); return c(client).get<MarketChart>('coins/' + encodeURIComponent(id) + '/market_chart/range', {vs_currency:'usd', ...range}); }
