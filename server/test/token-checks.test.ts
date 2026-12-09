import { describe, expect, it } from 'vitest';
import { isGenuineToken, isPoisonedLookalike } from '../lib/api/token-checks.js';
import { genuineToken, poisonedLookalike } from '../lib/fixtures/token-checks.js';
describe('token identity checks', () => { it('accepts immutable genuine metadata', () => expect(isGenuineToken(genuineToken, genuineToken.address)).toBe(true)); it('rejects a poisoned lookalike', () => { expect(isGenuineToken(poisonedLookalike, genuineToken.address)).toBe(false); expect(isPoisonedLookalike(poisonedLookalike, 'SOL', 'Wrapped SOL')).toBe(true); }); });
