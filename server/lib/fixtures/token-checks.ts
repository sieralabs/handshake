export const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
export const genuineToken = { address: 'So11111111111111111111111111111111111111112', symbol: 'SOL', name: 'Wrapped SOL', decimals: 9, authorities: { mint: null, freeze: null } } as const;
export const poisonedLookalike = { address: 'Token111111111111111111111111111111111111111', symbol: 'SOL', name: 'Wrapped SOL', decimals: 9, authorities: { mint: 'attacker', freeze: null } } as const;
