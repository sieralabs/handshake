import { Connection, PublicKey, SendTransactionError, SystemProgram, Transaction, type Commitment } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddress, getPermanentDelegate, unpackMint } from "@solana/spl-token";
import { buildSplTransferTransaction, MAX_U64 } from "./transfer";
import { confirmSignature, TransactionFailedError } from "./confirmation";
import type { WalletAccountLike, WalletSelection } from "./wallet";

export type SolanaCluster = "devnet" | "mainnet-beta";

export const CLUSTERS: Record<SolanaCluster, { label: string; chain: string; defaultRpc: string }> = {
  devnet: { label: "Solana devnet", chain: "solana:devnet", defaultRpc: "https://api.devnet.solana.com" },
  "mainnet-beta": { label: "Solana mainnet", chain: "solana:mainnet", defaultRpc: "https://api.mainnet-beta.solana.com" }
};

export function rpcUrlFor(cluster: SolanaCluster): string {
  const configured =
    cluster === "devnet" ? process.env.NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL : process.env.NEXT_PUBLIC_SOLANA_MAINNET_RPC_URL;
  return configured?.trim() || CLUSTERS[cluster].defaultRpc;
}

export function explorerTxUrl(signature: string, cluster: SolanaCluster): string {
  const base = `https://explorer.solana.com/tx/${encodeURIComponent(signature)}`;
  return cluster === "mainnet-beta" ? base : `${base}?cluster=${cluster}`;
}

export const UNCONFIRMED_AUTHORITIES_REASON = "Mint and freeze authority status could not be confirmed from on-chain evidence.";

export const MAINNET_ONLY_SIGNAL_REASON = "The Signal Card describes this address on mainnet; it does not verify the mint on the selected network.";

export function authoritiesConfirmedRevoked(checkCodes: readonly string[] = []): boolean {
  return checkCodes.includes("REVOKED_MINT_AUTHORITY") && checkCodes.includes("REVOKED_FREEZE_AUTHORITY");
}

export function permanentDelegateCheckCode(checkCodes: readonly string[] = []): boolean {
  return checkCodes.includes("PERMANENT_DELEGATE") || checkCodes.includes("PERMANENT_DELEGATE_UNKNOWN");
}

/** Only a mainnet send of a Genuine mint with both authorities confirmed revoked skips the explicit acknowledgement. */
export function requiresRiskAcknowledgement(
  status: string | null | undefined,
  checkCodes: readonly string[] = [],
  cluster: SolanaCluster = "mainnet-beta"
): boolean {
  return cluster !== "mainnet-beta" || status !== "Genuine" || !authoritiesConfirmedRevoked(checkCodes) || permanentDelegateCheckCode(checkCodes);
}

/** Parse a canonical base58 wallet address exactly as typed; never normalizes or substitutes. */
export function parseRecipient(value: string): PublicKey {
  const trimmed = value.trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed)) {
    throw new SendFlowError("invalid_recipient", "Enter the recipient as a canonical Solana address with no spaces.");
  }
  let key: PublicKey;
  try {
    key = new PublicKey(trimmed);
  } catch {
    throw new SendFlowError("invalid_recipient", "Enter the recipient as a canonical Solana address with no spaces.");
  }
  if (key.toBase58() !== trimmed) {
    throw new SendFlowError("invalid_recipient", "Enter the recipient as a canonical Solana address with no spaces.");
  }
  if (!PublicKey.isOnCurve(key.toBytes())) {
    throw new SendFlowError("invalid_recipient", "Recipient must be a wallet address, not a program-derived account.");
  }
  return key;
}

/** Convert a decimal UI amount into exact base units without floating-point rounding. */
export function parseUiAmount(value: string, decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
    throw new SendFlowError("invalid_amount", "Token decimals are invalid.");
  }
  const text = value.trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new SendFlowError("invalid_amount", "Enter a positive decimal amount, for example 1.25.");
  const [, whole, fraction = ""] = match;
  if (fraction.length > decimals) {
    throw new SendFlowError("invalid_amount", `This token supports at most ${decimals} decimal places.`);
  }
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0");
  if (units <= 0n) throw new SendFlowError("invalid_amount", "Amount must be greater than zero.");
  if (units > MAX_U64) throw new SendFlowError("invalid_amount", "Amount is too large for an SPL token transfer.");
  return units;
}

export function formatUnits(units: bigint, decimals: number): string {
  const base = 10n ** BigInt(decimals);
  const whole = units / base;
  const fraction = (units % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

/** A submitted transfer whose outcome is unknown and must be reconciled before another send. */
export interface PendingSend {
  signature: string;
  cluster: SolanaCluster;
  lastValidBlockHeight: number;
  mint: string;
  recipient: string;
  amountUi: string;
}

export class SendFlowError extends Error {
  constructor(public readonly code: string, message: string, public readonly pending?: PendingSend) {
    super(message);
    this.name = "SendFlowError";
  }
}

export type PendingSendOutcome = "confirmed" | "failed" | "expired" | "pending";

/** Resolve a pending send: a confirmed status is final; no status after the blockhash expired means it can never land. */
export async function reconcilePendingSend(connection: Connection, pending: PendingSend): Promise<PendingSendOutcome> {
  const lookup = () => connection.getSignatureStatuses([pending.signature], { searchTransactionHistory: true });
  const first = (await lookup()).value[0];
  if (first && (first.confirmationStatus === "confirmed" || first.confirmationStatus === "finalized")) {
    return first.err ? "failed" : "confirmed";
  }
  if (first) return "pending";
  const height = await connection.getBlockHeight("confirmed");
  if (height <= pending.lastValidBlockHeight) return "pending";
  return (await lookup()).value[0] ? "pending" : "expired";
}

export interface MintInfo {
  decimals: number;
  programId: PublicKey;
  permanentDelegate: string | null | undefined;
}

const SCALED_AMOUNT_EXTENSIONS = new Set(["scaledUiAmountConfig", "interestBearingConfig"]);

function permanentDelegateFromExtensions(info: Record<string, unknown>): string | null | undefined {
  if (typeof info.permanent_delegate === "string" && info.permanent_delegate.trim()) return info.permanent_delegate;
  if (info.permanent_delegate === null) return null;
  if (!Array.isArray(info.extensions)) return undefined;
  const extension = info.extensions.find((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const name = (entry as Record<string, unknown>).extension ?? (entry as Record<string, unknown>).type;
    return name === "permanentDelegate" || name === "permanent_delegate";
  });
  if (!extension || typeof extension !== "object") {
    const undecodable = info.extensions.length === 0 || info.extensions.some((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const name = (entry as Record<string, unknown>).extension ?? (entry as Record<string, unknown>).type;
      return name === "unparseableExtension" || name === "unparseable_extension";
    });
    return undecodable ? undefined : null;
  }
  const state = (extension as Record<string, unknown>).state;
  const stateRecord = state && typeof state === "object" ? state as Record<string, unknown> : {};
  const delegate = "delegate" in stateRecord
    ? stateRecord.delegate
    : "permanentDelegate" in stateRecord
      ? stateRecord.permanentDelegate
      : "permanent_delegate" in stateRecord
        ? stateRecord.permanent_delegate
        : (extension as Record<string, unknown>).delegate;
  return typeof delegate === "string" && delegate.trim() ? delegate : delegate === null ? null : undefined;
}

export async function fetchMintInfo(connection: Connection, mint: PublicKey, commitment: Commitment = "confirmed"): Promise<MintInfo> {
  const response = await connection.getParsedAccountInfo(mint, commitment);
  const account = response.value;
  if (!account) throw new SendFlowError("mint_not_found", "This mint does not exist on the selected network.");
  const programId = account.owner;
  if (!programId.equals(TOKEN_PROGRAM_ID) && !programId.equals(TOKEN_2022_PROGRAM_ID)) {
    throw new SendFlowError("not_a_mint", "This address is not an SPL token mint on the selected network.");
  }
  const parsed = (account.data as {
    parsed?: { type?: string; info?: { decimals?: unknown; extensions?: Array<{ extension?: unknown }> } };
  }).parsed;
  const decimals = parsed?.info?.decimals;
  if (parsed?.type !== "mint" || typeof decimals !== "number") {
    throw new SendFlowError("not_a_mint", "This address is not an SPL token mint on the selected network.");
  }
  const info = (parsed.info ?? {}) as Record<string, unknown>;
  const extensions = Array.isArray(info.extensions) ? info.extensions : [];
  if (extensions.some((entry) => typeof entry?.extension === "string" && SCALED_AMOUNT_EXTENSIONS.has(entry.extension))) {
    throw new SendFlowError(
      "unsupported_mint",
      "This token uses a scaled or interest-bearing display amount, which Handshake does not support for sends yet."
    );
  }
  let permanentDelegate = programId.equals(TOKEN_2022_PROGRAM_ID) ? permanentDelegateFromExtensions(info) : null;
  if (programId.equals(TOKEN_2022_PROGRAM_ID) && permanentDelegate === undefined) {
    const rawAccount = await connection.getAccountInfo(mint, commitment);
    if (rawAccount) {
      try {
        const decoded = unpackMint(mint, rawAccount, TOKEN_2022_PROGRAM_ID);
        const delegate = getPermanentDelegate(decoded)?.delegate;
        permanentDelegate = delegate && delegate.toBytes().some((byte) => byte !== 0) ? delegate.toBase58() : null;
      } catch {
        permanentDelegate = undefined;
      }
    }
  }
  return { decimals, programId, permanentDelegate };
}

interface SignTransactionFeature {
  signTransaction(...inputs: Array<{ account: WalletAccountLike; transaction: Uint8Array; chain?: string }>): Promise<
    ReadonlyArray<{ signedTransaction: Uint8Array }>
  >;
}

export function walletCanSign(selection: WalletSelection | null): boolean {
  const feature = selection?.wallet.features["solana:signTransaction"] as SignTransactionFeature | undefined;
  return typeof feature?.signTransaction === "function";
}

async function signWithWallet(selection: WalletSelection, transaction: Transaction, chain: string): Promise<Uint8Array> {
  const feature = selection.wallet.features["solana:signTransaction"] as SignTransactionFeature | undefined;
  if (typeof feature?.signTransaction !== "function") {
    throw new SendFlowError("wallet_unsupported", "The connected wallet does not support transaction signing.");
  }
  const unsigned = transaction.serialize({ requireAllSignatures: false, verifySignatures: false });
  let outputs: ReadonlyArray<{ signedTransaction: Uint8Array }>;
  try {
    outputs = await feature.signTransaction({ account: selection.account, transaction: unsigned, chain });
  } catch {
    throw new SendFlowError("wallet_rejected", "The wallet did not sign the transaction.");
  }
  const signed = outputs?.[0]?.signedTransaction;
  if (!(signed instanceof Uint8Array) || signed.length === 0) {
    throw new SendFlowError("wallet_rejected", "The wallet did not return a signed transaction.");
  }
  return signed;
}

export interface SplSendInput {
  connection: Connection;
  selection: WalletSelection;
  cluster: SolanaCluster;
  recipient: string;
  mint: string;
  amount: string;
  riskAcknowledged?: boolean;
  confirmationTimeoutMs?: number;
  onStage?: (stage: SendStage) => void;
  /** Called with the signed transfer before broadcast, and with null once its outcome is definite. */
  onPending?: (pending: PendingSend | null) => void;
}

export type SendStage = "preparing" | "signing" | "submitting" | "confirming";

export interface SplSendReceipt {
  signature: string;
  explorerUrl: string;
  cluster: SolanaCluster;
  sender: string;
  recipient: string;
  mint: string;
  amountUi: string;
  amountUnits: string;
  decimals: number;
}

const TRANSFER_CHECKED = 12;
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

function encodeBase58(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let out = "";
  while (value > 0n) {
    out = BASE58_ALPHABET[Number(value % 58n)] + out;
    value /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    out = "1" + out;
  }
  return out;
}

function transferAmount(data: Uint8Array): bigint | null {
  if (data.length < 10) return null;
  return new DataView(data.buffer, data.byteOffset, data.byteLength).getBigUint64(1, true);
}

function rpcMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "";
  if (/insufficient (funds|lamports)|debit an account|no record of a prior credit/i.test(raw)) {
    return "The sending wallet does not have enough SOL to pay the network fee.";
  }
  const firstLine = raw.split("\n")[0]?.slice(0, 200);
  return firstLine ? `The network rejected the transaction: ${firstLine}` : "The network rejected the transaction.";
}

/** Build, wallet-sign, submit, and confirm an SPL transfer to the exact recipient the user entered. */
export async function executeSplSend(input: SplSendInput): Promise<SplSendReceipt> {
  const { connection, selection, cluster } = input;
  const recipient = parseRecipient(input.recipient);
  let mint: PublicKey;
  try {
    mint = new PublicKey(input.mint.trim());
  } catch {
    throw new SendFlowError("invalid_mint", "Enter a valid canonical Solana mint address.");
  }
  if (mint.toBase58() !== input.mint.trim()) throw new SendFlowError("invalid_mint", "Enter a valid canonical Solana mint address.");
  if (recipient.equals(mint)) throw new SendFlowError("invalid_recipient", "The recipient is the token mint address, not a wallet.");
  const owner = new PublicKey(selection.account.address);
  input.onStage?.("preparing");

  const { decimals, programId, permanentDelegate } = await fetchMintInfo(connection, mint);
  if (programId.equals(TOKEN_2022_PROGRAM_ID) && permanentDelegate === undefined) {
    throw new SendFlowError(
      "permanent_delegate_unknown",
      "This Token-2022 mint's permanent-delegate status could not be confirmed from the selected RPC. Nothing was sent."
    );
  }
  if (permanentDelegate !== null && !input.riskAcknowledged) {
    throw new SendFlowError(
      "permanent_delegate_risk",
      "This mint has a permanent delegate that can transfer or burn holder tokens. Confirm the Signal Card warning before sending."
    );
  }
  const recipientAccount = await connection.getAccountInfo(recipient, "confirmed");
  if (recipientAccount && (recipientAccount.executable || !recipientAccount.owner.equals(SystemProgram.programId))) {
    throw new SendFlowError("invalid_recipient", "The recipient is a token mint, token account, program, or other non-wallet account.");
  }
  const amount = parseUiAmount(input.amount, decimals);

  const ownerAta = await getAssociatedTokenAddress(mint, owner, false, programId);
  let balance: bigint;
  try {
    const result = await connection.getTokenAccountBalance(ownerAta, "confirmed");
    balance = BigInt(result.value.amount);
  } catch {
    throw new SendFlowError("no_token_account", "The connected wallet holds no balance of this token on the selected network.");
  }
  if (balance < amount) {
    throw new SendFlowError(
      "insufficient_balance",
      `Insufficient token balance: wallet holds ${formatUnits(balance, decimals)}, transfer needs ${formatUnits(amount, decimals)}.`
    );
  }

  const transaction = await buildSplTransferTransaction({
    connection,
    owner,
    destination: recipient,
    mint,
    amount,
    decimals,
    tokenProgramId: programId,
    commitment: "confirmed"
  });

  input.onStage?.("signing");
  const signed = await signWithWallet(selection, transaction, CLUSTERS[cluster].chain);
  const signedTransaction = Transaction.from(signed);
  if (!bytesEqual(signedTransaction.serializeMessage(), transaction.serializeMessage())) {
    throw new SendFlowError("wallet_modified", "The wallet changed the transaction before signing; nothing was sent.");
  }
  const expectedDestination = await getAssociatedTokenAddress(mint, recipient, false, programId);
  const transfers = signedTransaction.instructions.filter((ix) => ix.programId.equals(programId) && ix.data[0] === TRANSFER_CHECKED);
  const transfer = transfers.length === 1 ? transfers[0] : undefined;
  if (!transfer || !transfer.keys[2]?.pubkey.equals(expectedDestination) || transferAmount(transfer.data) !== amount) {
    throw new SendFlowError("wallet_modified", "The signed transaction does not match the recipient and amount you entered; nothing was sent.");
  }

  input.onStage?.("submitting");
  const ownerSignature = signedTransaction.signatures.find((entry) => entry.publicKey.equals(owner))?.signature;
  if (!ownerSignature) throw new SendFlowError("wallet_rejected", "The wallet did not sign the transaction; nothing was sent.");
  const localSignature = encodeBase58(ownerSignature);
  const pendingFor = (signature: string): PendingSend => ({
    signature,
    cluster,
    lastValidBlockHeight: transaction.lastValidBlockHeight ?? 0,
    mint: mint.toBase58(),
    recipient: recipient.toBase58(),
    amountUi: formatUnits(amount, decimals)
  });
  input.onPending?.(pendingFor(localSignature));
  let signature: string;
  try {
    signature = await connection.sendRawTransaction(signed, { preflightCommitment: "confirmed" });
  } catch (error) {
    if (error instanceof SendTransactionError) {
      input.onPending?.(null);
      throw new SendFlowError("submit_failed", rpcMessage(error));
    }
    throw new SendFlowError(
      "submit_unknown",
      `The network did not answer, so the transfer may or may not have been sent. Check the explorer before retrying. Signature: ${localSignature}`,
      pendingFor(localSignature)
    );
  }

  input.onStage?.("confirming");
  try {
    await confirmSignature(connection, signature, { commitment: "confirmed", timeoutMs: input.confirmationTimeoutMs ?? 90_000 });
  } catch (error) {
    if (error instanceof TransactionFailedError) {
      input.onPending?.(null);
      throw new SendFlowError("confirm_failed", `The transaction was submitted but failed on-chain. Signature: ${signature}`);
    }
    throw new SendFlowError(
      "confirm_failed",
      `The transaction was submitted but not confirmed in time. Check the explorer before retrying. Signature: ${signature}`,
      pendingFor(signature)
    );
  }

  input.onPending?.(null);
  return {
    signature,
    explorerUrl: explorerTxUrl(signature, cluster),
    cluster,
    sender: owner.toBase58(),
    recipient: recipient.toBase58(),
    mint: mint.toBase58(),
    amountUi: formatUnits(amount, decimals),
    amountUnits: amount.toString(),
    decimals
  };
}
