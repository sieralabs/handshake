import type { WalletSelection } from './wallet';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function encodeBase58(bytes: Uint8Array): string {
  let num = 0n;
  for (const byte of bytes) num = num * 256n + BigInt(byte);
  let out = '';
  while (num > 0n) {
    out = BASE58_ALPHABET[Number(num % 58n)] + out;
    num /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    out = '1' + out;
  }
  return out || '1';
}

interface SignMessageFeature {
  signMessage(input: { account: WalletSelection['account']; message: Uint8Array }): Promise<
    ReadonlyArray<{ signature: Uint8Array }>
  >;
}

interface LegacySignMessageProvider {
  signMessage?(message: Uint8Array, display?: string): Promise<{ signature?: Uint8Array } | Uint8Array>;
}

export async function signWalletMessage(selection: WalletSelection, message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message);
  const feature = selection.wallet.features['solana:signMessage'] as SignMessageFeature | undefined;
  if (feature?.signMessage) {
    const outputs = await feature.signMessage({ account: selection.account, message: bytes });
    const sig = outputs?.[0]?.signature;
    if (!sig || sig.length !== 64) {
      throw new Error('Wallet returned an invalid message signature.');
    }
    return encodeBase58(sig);
  }

  const win = window as Window & { solflare?: LegacySignMessageProvider; solana?: LegacySignMessageProvider };
  const legacy = win.solflare ?? win.solana;
  if (legacy?.signMessage) {
    const res = await legacy.signMessage(bytes, 'utf8');
    const sig = res instanceof Uint8Array ? res : res?.signature;
    if (!sig || sig.length !== 64) {
      throw new Error('Wallet returned an invalid message signature.');
    }
    return encodeBase58(sig);
  }

  throw new Error('Connected wallet does not support off-chain message signing (solana:signMessage).');
}
