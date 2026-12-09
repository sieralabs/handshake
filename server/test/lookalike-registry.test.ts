import { describe, expect, it } from 'vitest';
import { DEFAULT_KNOWN_MINT_IDENTITIES, matchKnownLookalike } from '../lib/intelligence/lookalike-registry.js';

const canonical = 'So11111111111111111111111111111111111111112';
const lookalike = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const identity = [{ identityKey: 'wrapped-sol', canonicalMint: canonical, expectedName: 'Wrapped SOL', expectedSymbol: 'SOL', knownLookalikeMints: [lookalike] }];

describe('lookalike registry', () => {
  it('matches only an exact registered lookalike', () => {
    expect(matchKnownLookalike(lookalike, identity)).toMatchObject({ identityKey: 'wrapped-sol', enteredMint: lookalike, canonicalMint: canonical });
    expect(matchKnownLookalike(canonical, identity)).toBeNull();
    expect(matchKnownLookalike('11111111111111111111111111111111', identity)).toBeNull();
  });

  it('does not use name, symbol, or malformed records as heuristics', () => {
    expect(matchKnownLookalike('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', [{ ...identity[0], knownLookalikeMints: ['not-a-mint'] }])).toBeNull();
    expect(matchKnownLookalike('not-a-mint', identity)).toBeNull();
  });

  it('ships an auditable public impersonation fixture', () => {
    const record = DEFAULT_KNOWN_MINT_IDENTITIES[0];
    const match = matchKnownLookalike(record.knownLookalikeMints[0]);
    expect(match?.identityKey).toBe(record.identityKey);
    expect(match?.canonicalMint).toBe(record.canonicalMint);
    expect(match?.provenance).toContain('chainabuse.com');
  });
});
