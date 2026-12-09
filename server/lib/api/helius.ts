import { heliusClient, type HttpClient } from './client.js';
import { normalizeData } from './normalize.js';
import { positiveLimit, solanaAddress } from './validation.js';
export interface NativeSolTransaction { signature?: string; timestamp?: number; type?: string; nativeTransfers?: unknown[]; [key:string]: unknown }
export function nativeSolHistory(address: string, opts: {limit?:unknown; before?:string; client?:HttpClient} = {}) { solanaAddress(address); return (opts.client ?? heliusClient()).get<NativeSolTransaction[] | {data: NativeSolTransaction[]}>('v0/addresses/' + address + '/transactions', {api_type:'enhanced', limit:positiveLimit(opts.limit,100), before:opts.before}).then(normalizeData); }
