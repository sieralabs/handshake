import { Connection, type Commitment, type SignatureStatus } from "@solana/web3.js";

export interface ConfirmationOptions { commitment?: Commitment; timeoutMs?: number; pollIntervalMs?: number; }

export class TransactionFailedError extends Error {
  constructor(public readonly signature: string, public readonly transactionError: unknown) {
    super(`Transaction ${signature} failed: ${JSON.stringify(transactionError)}`);
    this.name = "TransactionFailedError";
  }
}

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export async function confirmSignature(connection: Connection, signature: string, options: ConfirmationOptions = {}): Promise<SignatureStatus> {
  const commitment = options.commitment ?? "confirmed";
  const timeoutMs = Math.max(1, options.timeoutMs ?? 60_000);
  const pollIntervalMs = Math.max(0, options.pollIntervalMs ?? 500);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const remaining = deadline - Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out waiting for transaction confirmation: ${signature}`)), remaining);
      });
      const response = await Promise.race([connection.getSignatureStatuses([signature]), timeout]);
      const status = response.value[0];
      if (status && commitmentSatisfied(status, commitment)) {
        if (status.err) throw new TransactionFailedError(signature, status.err);
        return status;
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
    await wait(Math.min(pollIntervalMs, Math.max(0, deadline - Date.now())));
  }
  throw new Error(`Timed out waiting for transaction confirmation: ${signature}`);
}

function commitmentSatisfied(status: SignatureStatus, commitment: Commitment): boolean {
  if (commitment === "processed") return status.confirmationStatus !== undefined;
  if (commitment === "confirmed") return status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized";
  return status.confirmationStatus === "finalized";
}

export async function confirmWithBlockhash(connection: Connection, signature: string, blockhash: string, lastValidBlockHeight: number, commitment: Commitment = "confirmed"): Promise<void> {
  const result = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, commitment);
  if (result.value.err) throw new TransactionFailedError(signature, result.value.err);
}
