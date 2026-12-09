export interface QuoteSubscription { symbol: string; currency: string; }
export interface QuoteEvent { symbol: string; price: number; timestamp: number; }
/** Transport-neutral scaffolding. The server owns the upstream key; browsers receive only normalized events. */
export interface QuoteStream { subscribe(subscription: QuoteSubscription, onQuote: (quote: QuoteEvent) => void): () => void; }
export function createQuoteStream(): QuoteStream { return { subscribe(subscription, onQuote) { if (!/^[A-Za-z0-9._:-]{2,128}$/.test(subscription.symbol)) throw new Error('invalid quote symbol'); if (!/^[a-z]{3,5}$/.test(subscription.currency)) throw new Error('invalid quote currency'); void onQuote; return () => undefined; } }; }
