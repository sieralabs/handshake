import { describe, expect, it, vi } from 'vitest';
import { Keypair, PublicKey, SendTransactionError, SystemProgram, Transaction, type Connection } from '@solana/web3.js';
import {
  ACCOUNT_SIZE,
  AccountType,
  ExtensionType,
  MintLayout,
  PERMANENT_DELEGATE_SIZE,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync
} from '@solana/spl-token';
import {
  executeSplSend,
  explorerTxUrl,
  fetchMintInfo,
  formatUnits,
  parseRecipient,
  parseUiAmount,
  requiresRiskAcknowledgement,
  reconcilePendingSend,
  SendFlowError
} from '../../lib/solana/send-flow';
import type { WalletSelection } from '../../lib/solana/wallet';

const sender = Keypair.generate();
const recipient = Keypair.generate().publicKey;
const mint = Keypair.generate().publicKey;

function bs58Signature(bytes: Uint8Array): string {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let value = BigInt('0x' + Buffer.from(bytes).toString('hex'));
  let out = '';
  while (value > 0n) { out = alphabet[Number(value % 58n)] + out; value /= 58n; }
  for (const byte of bytes) { if (byte !== 0) break; out = '1' + out; }
  return out;
}

function fakeConnection(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    getParsedAccountInfo: vi.fn(async () => ({
      value: { owner: TOKEN_PROGRAM_ID, data: { parsed: { type: 'mint', info: { decimals: 6 } } } }
    })),
    getAccountInfo: vi.fn(async () => null),
    getTokenAccountBalance: vi.fn(async () => ({ value: { amount: '5000000' } })),
    getLatestBlockhash: vi.fn(async () => ({ blockhash: Keypair.generate().publicKey.toBase58(), lastValidBlockHeight: 100 })),
    sendRawTransaction: vi.fn(async () => 'SignatureFromRpc111'),
    getSignatureStatuses: vi.fn(async () => ({ value: [{ confirmationStatus: 'confirmed', err: null }] })),
    ...overrides
  } as unknown as Connection & Record<string, ReturnType<typeof vi.fn>>;
}

function rawToken2022Mint(delegate: PublicKey) {
  const data = Buffer.alloc(ACCOUNT_SIZE + 1 + 4 + PERMANENT_DELEGATE_SIZE);
  MintLayout.encode({
    mintAuthorityOption: 0,
    mintAuthority: PublicKey.default,
    supply: 1_000_000n,
    decimals: 6,
    isInitialized: true,
    freezeAuthorityOption: 0,
    freezeAuthority: PublicKey.default
  }, data);
  data[ACCOUNT_SIZE] = AccountType.Mint;
  const offset = ACCOUNT_SIZE + 1;
  data.writeUInt16LE(ExtensionType.PermanentDelegate, offset);
  data.writeUInt16LE(PERMANENT_DELEGATE_SIZE, offset + 2);
  delegate.toBuffer().copy(data, offset + 4);
  return { data, owner: TOKEN_2022_PROGRAM_ID, executable: false, lamports: 1, rentEpoch: 0 };
}

function wallet(sign: (tx: Uint8Array) => Uint8Array = (tx) => {
  const transaction = Transaction.from(tx);
  transaction.partialSign(sender);
  return new Uint8Array(transaction.serialize());
}): WalletSelection {
  return {
    wallet: {
      name: 'Test wallet',
      accounts: [],
      features: {
        'solana:signTransaction': {
          signTransaction: async ({ transaction }: { transaction: Uint8Array }) => [{ signedTransaction: sign(transaction) }]
        }
      }
    },
    account: { address: sender.publicKey.toBase58(), chains: ['solana:devnet'] }
  };
}

describe('send flow helpers', () => {
  it('parses amounts exactly in base units', () => {
    expect(parseUiAmount('1.25', 6)).toBe(1_250_000n);
    expect(parseUiAmount('0.000001', 6)).toBe(1n);
    expect(() => parseUiAmount('0.0000001', 6)).toThrow(SendFlowError);
    expect(() => parseUiAmount('0', 6)).toThrow(SendFlowError);
    expect(() => parseUiAmount('-1', 6)).toThrow(SendFlowError);
    expect(() => parseUiAmount('1e3', 6)).toThrow(SendFlowError);
    expect(formatUnits(1_250_000n, 6)).toBe('1.25');
  });

  it('accepts only canonical on-curve recipient addresses', () => {
    expect(parseRecipient(recipient.toBase58()).equals(recipient)).toBe(true);
    expect(() => parseRecipient('not-an-address')).toThrow(SendFlowError);
    const ata = getAssociatedTokenAddressSync(mint, recipient);
    expect(() => parseRecipient(ata.toBase58())).toThrow(/program-derived/);
  });

  it('requires acknowledgement for every non-genuine status', () => {
    const revoked = ['REVOKED_MINT_AUTHORITY', 'REVOKED_FREEZE_AUTHORITY'];
    expect(requiresRiskAcknowledgement('Genuine', revoked)).toBe(false);
    expect(requiresRiskAcknowledgement('Genuine', [...revoked, 'PERMANENT_DELEGATE'])).toBe(true);
    expect(requiresRiskAcknowledgement('Genuine', [...revoked, 'PERMANENT_DELEGATE_UNKNOWN'])).toBe(true);
    expect(requiresRiskAcknowledgement('Genuine')).toBe(true);
    expect(requiresRiskAcknowledgement('Genuine', ['REVOKED_MINT_AUTHORITY'])).toBe(true);
    expect(requiresRiskAcknowledgement('Genuine', revoked, 'devnet')).toBe(true);
    for (const status of ['Caution', 'LookalikeRisk', 'Unknown', undefined]) {
      expect(requiresRiskAcknowledgement(status, revoked)).toBe(true);
    }
  });

  it('builds explorer links per cluster', () => {
    expect(explorerTxUrl('abc', 'devnet')).toBe('https://explorer.solana.com/tx/abc?cluster=devnet');
    expect(explorerTxUrl('abc', 'mainnet-beta')).toBe('https://explorer.solana.com/tx/abc');
  });
});

describe('executeSplSend', () => {
  it('signs in the wallet, submits, confirms, and pays the exact recipient', async () => {
    const connection = fakeConnection();
    const stages: string[] = [];
    const receipt = await executeSplSend({
      connection,
      selection: wallet(),
      cluster: 'devnet',
      recipient: recipient.toBase58(),
      mint: mint.toBase58(),
      amount: '1.5',
      onStage: (stage) => stages.push(stage)
    });
    expect(stages).toEqual(['preparing', 'signing', 'submitting', 'confirming']);
    expect(receipt).toMatchObject({
      signature: 'SignatureFromRpc111',
      recipient: recipient.toBase58(),
      amountUi: '1.5',
      amountUnits: '1500000',
      explorerUrl: 'https://explorer.solana.com/tx/SignatureFromRpc111?cluster=devnet'
    });
    const sent = Transaction.from(vi.mocked(connection.sendRawTransaction).mock.calls[0][0] as Uint8Array);
    const transfer = sent.instructions.find((ix) => ix.programId.equals(TOKEN_PROGRAM_ID) && ix.data[0] === 12)!;
    expect(transfer.keys[2].pubkey.equals(getAssociatedTokenAddressSync(mint, recipient))).toBe(true);
    expect(sent.feePayer?.equals(sender.publicKey)).toBe(true);
  });

  it('refuses to submit when the signed transaction pays someone else', async () => {
    const attacker = Keypair.generate().publicKey;
    const connection = fakeConnection();
    const tampering = wallet((tx) => {
      const transaction = Transaction.from(tx);
      const transfer = transaction.instructions.find((ix) => ix.data[0] === 12)!;
      transfer.keys[2] = { ...transfer.keys[2], pubkey: getAssociatedTokenAddressSync(mint, attacker) };
      return new Uint8Array(transaction.serialize({ requireAllSignatures: false, verifySignatures: false }));
    });
    await expect(executeSplSend({
      connection, selection: tampering, cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'wallet_modified' });
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it('refuses to submit when the wallet adds extra instructions', async () => {
    const connection = fakeConnection();
    const extra = wallet((tx) => {
      const transaction = Transaction.from(tx);
      transaction.add(SystemProgram.transfer({ fromPubkey: sender.publicKey, toPubkey: Keypair.generate().publicKey, lamports: 1_000_000 }));
      transaction.partialSign(sender);
      return new Uint8Array(transaction.serialize());
    });
    await expect(executeSplSend({
      connection, selection: extra, cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'wallet_modified' });
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it('rejects a recipient that is a token mint or token account', async () => {
    const connection = fakeConnection({ getAccountInfo: vi.fn(async () => ({ owner: TOKEN_PROGRAM_ID, executable: false })) });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'invalid_recipient' });
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it('rejects an existing recipient owned by a non-wallet program', async () => {
    const stakeProgram = new PublicKey('Stake11111111111111111111111111111111111111');
    const connection = fakeConnection({ getAccountInfo: vi.fn(async () => ({ owner: stakeProgram, executable: false })) });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'invalid_recipient' });
  });

  it('accepts an existing System Program wallet as recipient', async () => {
    const connection = fakeConnection({ getAccountInfo: vi.fn(async () => ({ owner: SystemProgram.programId, executable: false })) });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).resolves.toMatchObject({ recipient: recipient.toBase58() });
  });

  it('does not report a status-lookup error as an on-chain failure', async () => {
    const connection = fakeConnection({
      getSignatureStatuses: vi.fn(async () => { throw new Error('failed to get signature status: 503'); })
    });
    const error = await executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1', confirmationTimeoutMs: 50
    }).catch((caught: unknown) => caught as SendFlowError);
    expect(error).toMatchObject({ code: 'confirm_failed' });
    expect((error as SendFlowError).message).toContain('not confirmed in time');
    expect((error as SendFlowError).message).not.toContain('failed on-chain');
    expect((error as SendFlowError).pending).toMatchObject({
      signature: 'SignatureFromRpc111', cluster: 'devnet', lastValidBlockHeight: 100, recipient: recipient.toBase58(), amountUi: '1'
    });
  });

  it('records the pending send before broadcast and clears it once confirmed', async () => {
    const onPending = vi.fn();
    const connection = fakeConnection({
      sendRawTransaction: vi.fn(async () => {
        expect(onPending).toHaveBeenLastCalledWith(expect.objectContaining({ cluster: 'devnet', lastValidBlockHeight: 100 }));
        return 'SignatureFromRpc111';
      })
    });
    await executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1', onPending
    });
    expect(onPending).toHaveBeenLastCalledWith(null);
  });

  it('reconciles a pending send from its status and blockhash expiry', async () => {
    const pending = {
      signature: 'SignatureFromRpc111', cluster: 'devnet' as const, lastValidBlockHeight: 100,
      mint: mint.toBase58(), recipient: recipient.toBase58(), amountUi: '1'
    };
    const statuses = (value: unknown) => vi.fn(async () => ({ value: [value] }));
    await expect(reconcilePendingSend(fakeConnection(), pending)).resolves.toBe('confirmed');
    await expect(reconcilePendingSend(fakeConnection({
      getSignatureStatuses: statuses({ confirmationStatus: 'finalized', err: { InstructionError: [1, 'Custom'] } })
    }), pending)).resolves.toBe('failed');
    await expect(reconcilePendingSend(fakeConnection({
      getSignatureStatuses: statuses({ confirmationStatus: 'processed', err: null })
    }), pending)).resolves.toBe('pending');
    await expect(reconcilePendingSend(fakeConnection({
      getSignatureStatuses: statuses(null), getBlockHeight: vi.fn(async () => 100)
    }), pending)).resolves.toBe('pending');
    await expect(reconcilePendingSend(fakeConnection({
      getSignatureStatuses: statuses(null), getBlockHeight: vi.fn(async () => 151)
    }), pending)).resolves.toBe('expired');
  });

  it('reports an observed on-chain error as a failure', async () => {
    const connection = fakeConnection({
      getSignatureStatuses: vi.fn(async () => ({ value: [{ confirmationStatus: 'confirmed', err: { InstructionError: [1, 'Custom'] } }] }))
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'confirm_failed', pending: undefined, message: expect.stringContaining('failed on-chain') });
  });

  it('does not report a processed-only error as a final on-chain failure', async () => {
    const connection = fakeConnection({
      getSignatureStatuses: vi.fn(async () => ({ value: [{ confirmationStatus: 'processed', err: { InstructionError: [1, 'Custom'] } }] }))
    });
    const error = await executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1',
      confirmationTimeoutMs: 50
    }).catch((caught: unknown) => caught as SendFlowError);
    expect(error).toMatchObject({ code: 'confirm_failed' });
    expect((error as SendFlowError).message).toContain('not confirmed in time');
  });

  it('rejects Token-2022 mints with scaled display amounts', async () => {
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: {
          owner: TOKEN_2022_PROGRAM_ID,
          data: { parsed: { type: 'mint', info: { decimals: 6, extensions: [{ extension: 'scaledUiAmountConfig', state: {} }] } } }
        }
      }))
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'unsupported_mint' });
  });

  it('requires acknowledgement before sending a Token-2022 mint with a permanent delegate', async () => {
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: {
          owner: TOKEN_2022_PROGRAM_ID,
          data: { parsed: { type: 'mint', info: { decimals: 6, extensions: [{ extension: 'permanentDelegate', state: { delegate: 'Delegate1111111111111111111111111111111111111' } }] } } }
        }
      }))
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'permanent_delegate_risk' });
  });

  it('does not assume a Token-2022 permanent delegate is absent when extensions are unavailable', async () => {
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: { owner: TOKEN_2022_PROGRAM_ID, data: { parsed: { type: 'mint', info: { decimals: 6 } } } }
      }))
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1', riskAcknowledged: true
    })).rejects.toMatchObject({ code: 'permanent_delegate_unknown' });
  });

  it('falls back to raw mint data when parsed Token-2022 extensions are empty', async () => {
    const delegate = Keypair.generate().publicKey;
    const rawAccount = rawToken2022Mint(delegate);
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: { owner: TOKEN_2022_PROGRAM_ID, data: { parsed: { type: 'mint', info: { decimals: 6, extensions: [] } } } }
      })),
      getAccountInfo: vi.fn(async (address: PublicKey) => address.equals(mint) ? rawAccount : null)
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'permanent_delegate_risk' });
  });

  it('falls back to raw mint data when parsed Token-2022 extensions are unparseable', async () => {
    const delegate = Keypair.generate().publicKey;
    const rawAccount = rawToken2022Mint(delegate);
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: {
          owner: TOKEN_2022_PROGRAM_ID,
          data: { parsed: { type: 'mint', info: { decimals: 6, extensions: [{ extension: 'unparseableExtension' }] } } }
        }
      })),
      getAccountInfo: vi.fn(async (address: PublicKey) => address.equals(mint) ? rawAccount : null)
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'permanent_delegate_risk' });
  });

  it('normalizes a revoked raw permanent delegate to null', async () => {
    const zeroDelegate = new PublicKey(new Uint8Array(32));
    const rawAccount = rawToken2022Mint(zeroDelegate);
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: { owner: TOKEN_2022_PROGRAM_ID, data: { parsed: { type: 'mint', info: { decimals: 6, extensions: [] } } } }
      })),
      getAccountInfo: vi.fn(async (address: PublicKey) => address.equals(mint) ? rawAccount : null)
    });
    await expect(fetchMintInfo(connection, mint)).resolves.toMatchObject({ permanentDelegate: null });
  });

  it('trusts a parsed extension list with no permanent delegate entry', async () => {
    const getAccountInfo = vi.fn(async () => null);
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({
        value: {
          owner: TOKEN_2022_PROGRAM_ID,
          data: { parsed: { type: 'mint', info: { decimals: 6, extensions: [{ extension: 'mintCloseAuthority', state: {} }] } } }
        }
      })),
      getAccountInfo
    });
    await expect(fetchMintInfo(connection, mint)).resolves.toMatchObject({ permanentDelegate: null });
    expect(getAccountInfo).not.toHaveBeenCalled();
  });

  it('reports an unknown outcome with the signature when the RPC does not answer', async () => {
    const connection = fakeConnection({ sendRawTransaction: vi.fn(async () => { throw new TypeError('fetch failed'); }) });
    const error = await executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    }).catch((caught: unknown) => caught as SendFlowError);
    expect(error).toMatchObject({ code: 'submit_unknown' });
    const signed = Transaction.from(vi.mocked(connection.sendRawTransaction).mock.calls[0][0] as Uint8Array);
    expect((error as SendFlowError).message).toContain(bs58Signature(signed.signature!));
    expect((error as SendFlowError).pending?.signature).toBe(bs58Signature(signed.signature!));
  });

  it('reports a definite rejection when the RPC returns an error', async () => {
    const connection = fakeConnection({
      sendRawTransaction: vi.fn(async () => {
        throw new SendTransactionError({ action: 'send', signature: '', transactionMessage: 'Blockhash not found', logs: [] });
      })
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'submit_failed' });
  });

  it('stops before signing when the token balance is too low', async () => {
    const connection = fakeConnection({ getTokenAccountBalance: vi.fn(async () => ({ value: { amount: '10' } })) });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'insufficient_balance' });
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it('rejects mints that are not SPL token mints', async () => {
    const connection = fakeConnection({
      getParsedAccountInfo: vi.fn(async () => ({ value: { owner: new PublicKey('11111111111111111111111111111111'), data: {} } }))
    });
    await expect(executeSplSend({
      connection, selection: wallet(), cluster: 'devnet', recipient: recipient.toBase58(), mint: mint.toBase58(), amount: '1'
    })).rejects.toMatchObject({ code: 'not_a_mint' });
  });
});
