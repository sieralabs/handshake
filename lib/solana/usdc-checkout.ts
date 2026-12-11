import { Connection, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync
} from '@solana/spl-token';
import { confirmSignature } from './confirmation';
import { rpcUrlFor } from './send-flow';
import type { WalletSelection } from './wallet';

const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

interface SignTransactionFeature {
  signTransaction(input: {
    transaction: Uint8Array;
    account: WalletSelection['account'];
    chain?: string;
  }): Promise<ReadonlyArray<{ signedTransaction: Uint8Array }>>;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, idx) => byte === b[idx]);
}

function encodeBase58(bytes: Uint8Array): string {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let value = 0n;
  for (const b of bytes) value = value * 256n + BigInt(b);
  let out = '';
  while (value > 0n) {
    out = ALPHABET[Number(value % 58n)] + out;
    value /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = '1' + out;
  }
  return out;
}

export interface PendingUsdcCheckout {
  intentId: string;
  tier: 'pro' | 'institutional';
  priceUsdc: number;
  signature: string;
  intentExpiresAtMs: number;
  savedAtMs: number;
}

export async function executeUsdcCheckoutTransfer(params: {
  selection: WalletSelection;
  usdcMint: string;
  treasury: string;
  amountAtomic: number;
  memo: string;
  intentId?: string;
  tier?: 'pro' | 'institutional';
  priceUsdc?: number;
  expiresAtMs?: number;
  onSignedPending?: (pending: PendingUsdcCheckout) => void;
  onStage?: (stage: string) => void;
}): Promise<string> {
  if (params.expiresAtMs && Date.now() >= params.expiresAtMs) {
    throw new Error('Checkout session expired. Create a fresh checkout before paying.');
  }
  const connection = new Connection(rpcUrlFor('mainnet-beta'), 'confirmed');
  const sender = new PublicKey(params.selection.account.address);
  const mint = new PublicKey(params.usdcMint);
  const treasury = new PublicKey(params.treasury);

  const senderAta = getAssociatedTokenAddressSync(mint, sender, false, TOKEN_PROGRAM_ID);
  const treasuryAta = getAssociatedTokenAddressSync(mint, treasury, false, TOKEN_PROGRAM_ID);

  params.onStage?.('Preparing Mainnet USDC checkout transaction…');
  const balance = await connection.getTokenAccountBalance(senderAta, 'confirmed').catch(() => null);
  const available = BigInt(balance?.value?.amount ?? '0');
  if (available < BigInt(params.amountAtomic)) {
    throw new Error(
      `Insufficient Mainnet USDC balance. Needed ${(params.amountAtomic / 1_000_000).toFixed(2)} USDC.`
    );
  }

  const latest = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({
    feePayer: sender,
    blockhash: latest.blockhash,
    lastValidBlockHeight: latest.lastValidBlockHeight
  });

  tx.add(
    createAssociatedTokenAccountIdempotentInstruction(sender, treasuryAta, treasury, mint, TOKEN_PROGRAM_ID),
    createTransferCheckedInstruction(
      senderAta,
      mint,
      treasuryAta,
      sender,
      BigInt(params.amountAtomic),
      6,
      [],
      TOKEN_PROGRAM_ID
    ),
    new TransactionInstruction({
      keys: [{ pubkey: sender, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(params.memo, 'utf8')
    })
  );

  const feature = params.selection.wallet.features['solana:signTransaction'] as SignTransactionFeature | undefined;
  if (!feature?.signTransaction) {
    throw new Error('Connected wallet does not support solana:signTransaction.');
  }

  params.onStage?.('Approve Mainnet USDC transfer in your wallet…');
  const [output] = await feature.signTransaction({
    transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }),
    account: params.selection.account,
    chain: 'solana:mainnet'
  });
  if (!output?.signedTransaction) {
    throw new Error('Wallet did not return a signed transaction.');
  }

  const signedTx = Transaction.from(output.signedTransaction);
  if (!bytesEqual(signedTx.serializeMessage(), tx.serializeMessage())) {
    throw new Error('Wallet altered transaction instructions; checkout aborted.');
  }

  const sigBytes = signedTx.signatures.find((entry) => entry.publicKey.equals(sender))?.signature;
  if (!sigBytes) {
    throw new Error('Signed transaction is missing the wallet signature.');
  }
  const signature = encodeBase58(sigBytes);

  if (params.expiresAtMs && Date.now() >= params.expiresAtMs) {
    throw new Error('Checkout session expired before broadcast. Create a new checkout without repeating payment.');
  }

  if (params.intentId && params.tier && params.priceUsdc !== undefined && params.expiresAtMs) {
    params.onSignedPending?.({
      intentId: params.intentId,
      tier: params.tier,
      priceUsdc: params.priceUsdc,
      signature,
      intentExpiresAtMs: params.expiresAtMs,
      savedAtMs: Date.now()
    });
  }

  params.onStage?.('Submitting Mainnet USDC payment…');
  await connection.sendRawTransaction(output.signedTransaction, {
    skipPreflight: false,
    preflightCommitment: 'confirmed'
  });

  params.onStage?.('Confirming on Solana Mainnet…');
  await confirmSignature(connection, signature, { commitment: 'confirmed' });
  return signature;
}
