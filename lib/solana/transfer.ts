import {
  Connection,
  PublicKey,
  Transaction,
  type Commitment,
  type Signer,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { createMemoInstruction } from "@solana/spl-memo";

export const MAX_U64 = 18_446_744_073_709_551_615n;

export interface WalletSigner {
  signAndSendTransaction(transaction: Transaction): Promise<{ signature: string } | string>;
}

export interface SplTransferRequest {
  connection: Connection;
  signer: WalletSigner;
  owner: PublicKey;
  destination: PublicKey;
  mint: PublicKey;
  amount: bigint | number | string;
  decimals: number;
  memo?: string;
  commitment?: Commitment;
  /** SPL Token or Token-2022 program that owns the mint; defaults to the classic SPL Token program. */
  tokenProgramId?: PublicKey;
  /** Reserved for a future signer flow; this wallet-only flow cannot co-sign sponsored transactions. */
  payer?: Signer;
}

export interface SplTransferResult {
  signature: string;
  owner: PublicKey;
  destination: PublicKey;
  mint: PublicKey;
  amount: bigint;
  memo?: string;
}

export function parseTokenAmount(value: bigint | number | string): bigint {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new RangeError("SPL transfer amount must be a safe integer");
    value = BigInt(value);
  } else if (typeof value === "string") {
    if (!/^\d+$/.test(value)) throw new RangeError("SPL transfer amount must be an unsigned integer");
    value = BigInt(value);
  }
  if (value < 0n || value > MAX_U64) throw new RangeError("SPL transfer amount must fit in an unsigned 64-bit integer");
  return value;
}

export async function buildSplTransferTransaction(request: Omit<SplTransferRequest, "signer">): Promise<Transaction> {
  if (request.payer) {
    throw new Error("Sponsored payer signing is not supported by this wallet flow; omit payer or provide a signer flow that explicitly co-signs.");
  }
  const amount = parseTokenAmount(request.amount);
  const programId = request.tokenProgramId ?? TOKEN_PROGRAM_ID;
  const ownerAta = await getAssociatedTokenAddress(request.mint, request.owner, false, programId);
  const destinationAta = await getAssociatedTokenAddress(request.mint, request.destination, false, programId);
  const transaction = new Transaction();
  transaction.add(
    createAssociatedTokenAccountIdempotentInstruction(
      request.owner,
      destinationAta,
      request.destination,
      request.mint,
      programId,
    ),
    createTransferCheckedInstruction(
      ownerAta,
      request.mint,
      destinationAta,
      request.owner,
      amount,
      request.decimals,
      [],
      programId,
    ),
  );
  if (request.memo) transaction.add(createMemoInstruction(request.memo, [request.owner]));
  transaction.feePayer = request.owner;
  const latest = await request.connection.getLatestBlockhash(request.commitment);
  transaction.recentBlockhash = latest.blockhash;
  transaction.lastValidBlockHeight = latest.lastValidBlockHeight;
  return transaction;
}

export async function sendSplTransfer(request: SplTransferRequest): Promise<SplTransferResult> {
  const amount = parseTokenAmount(request.amount);
  const transaction = await buildSplTransferTransaction(request);
  const sent = await request.signer.signAndSendTransaction(transaction);
  const signature = typeof sent === "string" ? sent : sent.signature;
  if (!signature) throw new Error("Wallet did not return a transaction signature");
  return { signature, owner: request.owner, destination: request.destination, mint: request.mint, amount, memo: request.memo };
}
