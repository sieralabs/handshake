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
  /** Alias useful for QR libraries: encode this exact string as a QR payload. */
  qrPayload: string;
}

const asText = (value: PublicKey | string): string => value instanceof PublicKey ? value.toBase58() : value;

export function createReferenceKeypair(): Keypair {
  return Keypair.generate();
}

export function buildSolanaPayTransferRequest(request: SolanaPayRequest): SolanaPayTransferRequest {
  const reference = request.reference ? new PublicKey(request.reference) : createReferenceKeypair().publicKey;
  const params = new URLSearchParams();
  if (request.amount !== undefined) params.set("amount", String(request.amount));
  if (request.splToken) params.set("spl-token", asText(request.splToken));
  params.set("reference", reference.toBase58());
  if (request.label) params.set("label", request.label);
  if (request.message) params.set("message", request.message);
  if (request.memo) params.set("memo", request.memo);
  const query = params.toString();
  const url = `solana:${asText(request.recipient)}${query ? `?${query}` : ""}`;
  return { url, reference, qrPayload: url };
}

export function solanaPayQrPayload(request: SolanaPayRequest): string {
  return buildSolanaPayTransferRequest(request).qrPayload;
}

export interface ActionPayMeOptions {
  actionUrl: string;
  label?: string;
}

/** Creates a Blink-compatible dial.to URL around a Solana Action endpoint. */
export function createBlinkPayMeLink(options: ActionPayMeOptions): string {
  const action = options.actionUrl.trim();
  if (!/^https:\/\//i.test(action)) throw new TypeError("Action URL must use HTTPS");
  const encoded = encodeURIComponent(`solana-action:${action}`);
  return `https://dial.to/?action=${encoded}${options.label ? `&label=${encodeURIComponent(options.label)}` : ""}`;
}

/** Direct Solana Action URL helper, suitable for a shareable pay-me endpoint. */
export function createSolanaActionPayMeUrl(actionUrl: string): string {
  const action = actionUrl.trim();
  if (!/^https:\/\//i.test(action)) throw new TypeError("Action URL must use HTTPS");
  return `solana-action:${action}`;
}
