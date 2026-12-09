import { Keypair, PublicKey } from "@solana/web3.js";

export interface SolanaPayRequest {
  recipient: PublicKey | string;
  amount?: bigint | number | string;
  splToken?: PublicKey | string;
  reference?: PublicKey | string;
  label?: string;
  message?: string;
  memo?: string;
}

export interface SolanaPayTransferRequest {
  url: string;
  reference: PublicKey;
  qrPayload: string;
}

const asText = (value: PublicKey | string): string => new PublicKey(value).toBase58();

function serializeAmount(value: bigint | number | string): string {
  if (typeof value === "bigint") { if (value < 0n) throw new RangeError("Solana Pay amount must not be negative"); return value.toString(); }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0 || (Number.isInteger(value) && !Number.isSafeInteger(value))) {
      throw new RangeError("Solana Pay amount must be finite and safe");
    }
    const text = String(value);
    if (/e/i.test(text)) throw new RangeError("Solana Pay amount must not use scientific notation");
    return text;
  }
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw new RangeError("Solana Pay amount must be a non-negative decimal number");
  return value;
}

export function createReferenceKeypair(): Keypair { return Keypair.generate(); }

export function buildSolanaPayTransferRequest(request: SolanaPayRequest): SolanaPayTransferRequest {
  const reference = request.reference ? new PublicKey(request.reference) : createReferenceKeypair().publicKey;
  const params = new URLSearchParams();
  if (request.amount !== undefined) params.set("amount", serializeAmount(request.amount));
  if (request.splToken) params.set("spl-token", asText(request.splToken));
  params.set("reference", reference.toBase58());
  if (request.label) params.set("label", request.label);
  if (request.message) params.set("message", request.message);
  if (request.memo) params.set("memo", request.memo);
  const query = params.toString();
  const url = `solana:${asText(request.recipient)}${query ? `?${query}` : ""}`;
  return { url, reference, qrPayload: url };
}

export function solanaPayQrPayload(request: SolanaPayRequest): string { return buildSolanaPayTransferRequest(request).qrPayload; }

export interface ActionPayMeOptions { actionUrl: string; label?: string; }
export function createBlinkPayMeLink(options: ActionPayMeOptions): string {
  const action = options.actionUrl.trim();
  if (!/^https:\/\//i.test(action)) throw new TypeError("Action URL must use HTTPS");
  const encoded = encodeURIComponent(`solana-action:${action}`);
  return `https://dial.to/?action=${encoded}${options.label ? `&label=${encodeURIComponent(options.label)}` : ""}`;
}
export function createSolanaActionPayMeUrl(actionUrl: string): string {
  const action = actionUrl.trim();
  if (!/^https:\/\//i.test(action)) throw new TypeError("Action URL must use HTTPS");
  return `solana-action:${action}`;
}
