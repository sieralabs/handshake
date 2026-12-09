import { Connection, type Commitment, type SignatureStatus } from "@solana/web3.js";

export interface ConfirmationOptions {
  commitment?: Commitment;
  timeoutMs?: number;
  pollIntervalMs?: number;
}

export async function confirmSignature(
  connection: Connection,
  signature: string,
  options: ConfirmationOptions = {},
): Promise<SignatureStatus> {
  const commitment = options.commitment ?? "confirmed";
  const timeoutMs = options.timeoutMs ?? 60_000;
  const pollIntervalMs = options.pollIntervalMs ?? 500;
  const started = Date.now();
  while (Date.now() - started <= timeoutMs) {
    const response = await connection.getSignatureStatuses([signature]);
    const status = response.value[0];
    if (status?.err) throw new Error(`Transaction ${signature} failed: ${JSON.stringify(status.err)}`);
    if (status && commitmentSatisfied(status, commitment)) return status;
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
  throw new Error(`Timed out waiting for transaction confirmation: ${signature}`);
}

function commitmentSatisfied(status: SignatureStatus, commitment: Commitment): boolean {
  if (commitment === "processed") return status.confirmationStatus !== undefined;
  if (commitment === "confirmed") return status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized";
  return status.confirmationStatus === "finalized";
}

export async function confirmWithBlockhash(
  connection: Connection,
  signature: string,
  blockhash: string,
  lastValidBlockHeight: number,
  commitment: Commitment = "confirmed",
): Promise<void> {
  const result = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, commitment);
  if (result.value.err) throw new Error(`Transaction ${signature} failed: ${JSON.stringify(result.value.err)}`);
}
