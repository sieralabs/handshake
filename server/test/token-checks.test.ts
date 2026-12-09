import { describe, expect, it } from 'vitest';
import { isGenuineToken, isPoisonedLookalike } from '../lib/api/token-checks.js';
import { genuineToken, poisonedLookalike, TOKEN_2022_PROGRAM_ID } from '../lib/fixtures/token-checks.js';
describe('token identity checks', () => { it('uses the canonical Token-2022 program id fixture', () => expect(TOKEN_2022_PROGRAM_ID).toBe('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'));  it('accepts immutable genuine metadata', () => expect(isGenuineToken(genuineToken, genuineToken.address)).toBe(true)); it('rejects a poisoned lookalike', () => { expect(isGenuineToken(poisonedLookalike, genuineToken.address)).toBe(false); expect(isPoisonedLookalike(poisonedLookalike, genuineToken.address, 'SOL', 'Wrapped SOL')).toBe(true); }); });
