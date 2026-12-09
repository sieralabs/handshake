import {
  Connection,
  PublicKey,
  Transaction,
  type Commitment,
  type Signer,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { createMemoInstruction } from "@solana/spl-memo";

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

export async function buildSplTransferTransaction(request: SplTransferRequest): Promise<Transaction> {
  const ownerAta = await getAssociatedTokenAddress(request.mint, request.owner);
  const destinationAta = await getAssociatedTokenAddress(request.mint, request.destination);
  const destinationInfo = await request.connection.getAccountInfo(destinationAta, request.commitment);
  const amount = BigInt(request.amount);
  if (amount < 0n) throw new RangeError("SPL transfer amount must be non-negative");

  const transaction = new Transaction();
  if (!destinationInfo) {
    transaction.add(
      createAssociatedTokenAccountInstruction(
        request.owner,
        destinationAta,
        request.destination,
        request.mint,
      ),
    );
  }
  transaction.add(
    createTransferCheckedInstruction(
      ownerAta,
      request.mint,
      destinationAta,
      request.owner,
      amount,
      request.decimals,
    ),
  );
  if (request.memo) transaction.add(createMemoInstruction(request.memo, [request.owner]));
  if (request.payer) transaction.feePayer = request.payer.publicKey;
  const latest = await request.connection.getLatestBlockhash(request.commitment);
  transaction.recentBlockhash = latest.blockhash;
  return transaction;
}

/** Builds, asks the connected wallet to sign/send, and returns the signature. */
export async function sendSplTransfer(request: SplTransferRequest): Promise<SplTransferResult> {
  const transaction = await buildSplTransferTransaction(request);
  const sent = await request.signer.signAndSendTransaction(transaction);
  const signature = typeof sent === "string" ? sent : sent.signature;
  if (!signature) throw new Error("Wallet did not return a transaction signature");
  return {
    signature,
    owner: request.owner,
    destination: request.destination,
    mint: request.mint,
    amount: BigInt(request.amount),
    memo: request.memo,
  };
}
