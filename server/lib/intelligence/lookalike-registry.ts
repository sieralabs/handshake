import { PublicKey } from '@solana/web3.js';

export interface KnownMintIdentity {
  identityKey: string;
  canonicalMint: string;
  expectedName?: string;
  expectedSymbol?: string;
  knownLookalikeMints: string[];
  provenance?: string;
}

export interface KnownLookalikeMatch {
  identityKey: string;
  enteredMint: string;
  canonicalMint: string;
  expectedName?: string;
  expectedSymbol?: string;
  provenance?: string;
}

/**
 * Publicly reported impersonation pairs. Exact registry membership is required;
 * names, symbols, prefixes, dust, and timing never classify a mint by themselves.
 * Source: Chainabuse Solana scam reports, consulted 2026-12-09.
 */
export const DEFAULT_KNOWN_MINT_IDENTITIES: readonly KnownMintIdentity[] = [
  {
    identityKey: 'noaf-n0af-impersonation',
    canonicalMint: 'noafKhcTKGZdBFsbWNp77Wtvr9LKkJnJddBmuurH7MT',
    expectedName: 'NOAF',
    expectedSymbol: 'NOAF',
    knownLookalikeMints: ['GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr'],
    provenance: 'https://chainabuse.com/en/chain/SOL'
  }
];

function canonical(value: string): string | null {
  try {
    if (!value || value.length < 32 || value.length > 44 || !/^[1-9A-HJ-NP-Za-km-z]+$/.test(value)) return null;
    const key = new PublicKey(value);
    return key.toBase58() === value ? value : null;
  } catch {
    return null;
  }
}

export function matchKnownLookalike(
  enteredMint: string,
  identities: readonly KnownMintIdentity[] = DEFAULT_KNOWN_MINT_IDENTITIES
): KnownLookalikeMatch | null {
  const entered = canonical(enteredMint);
  if (!entered) return null;
  const seen = new Set<string>();
  for (const identity of identities) {
    const canonicalMint = canonical(identity.canonicalMint);
    if (!canonicalMint || !identity.identityKey || seen.has(identity.identityKey)) continue;
    seen.add(identity.identityKey);
    const lookalikes = identity.knownLookalikeMints.map(canonical).filter((value): value is string => value !== null);
    if (lookalikes.includes(entered) && entered !== canonicalMint) {
      return {
        identityKey: identity.identityKey,
        enteredMint: entered,
        canonicalMint,
        expectedName: identity.expectedName,
        expectedSymbol: identity.expectedSymbol,
        provenance: identity.provenance
      };
    }
  }
  return null;
}
