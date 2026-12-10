import { PublicKey, Transaction } from "@solana/web3.js";

/** Wallet Standard boundaries. This module never touches browser globals at import time. */

export interface WalletAccountLike {
  address: string;
  publicKey?: Uint8Array;
  chains?: readonly string[];
}

export interface WalletFeatureLike {
  [feature: string]: unknown;
}

export interface ConnectFeature {
  connect(input?: unknown): Promise<{ accounts: readonly WalletAccountLike[] }>;
}

export interface StandardWalletLike {
  version?: string;
  name: string;
  icon?: string;
  chains?: readonly string[];
  accounts: readonly WalletAccountLike[];
  features: WalletFeatureLike;
}

interface LegacySolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  connect(): Promise<{ publicKey?: { toString(): string } }>;
  signTransaction?(transaction: Transaction): Promise<Transaction>;
  on?(event: 'accountChanged' | 'disconnect', listener: (publicKey?: { toString(): string } | null) => void): void;
  removeListener?(event: 'accountChanged' | 'disconnect', listener: (publicKey?: { toString(): string } | null) => void): void;
}

interface WalletEventsFeature {
  on(event: 'change', listener: (props: { accounts?: readonly WalletAccountLike[] }) => void): () => void;
}

export interface WalletSelection {
  wallet: StandardWalletLike;
  account: WalletAccountLike;
}

function isSolanaCompatible(wallet: StandardWalletLike): boolean {
  const chains = [...(wallet.chains ?? []), ...(wallet.accounts ?? []).flatMap((account) => account.chains ?? [])];
  return chains.some((chain) => chain === 'solana' || chain.startsWith('solana:'));
}

export function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof navigator !== "undefined";
}

function legacyWallet(): StandardWalletLike | undefined {
  const browserWindow = window as Window & { solana?: LegacySolanaProvider; solflare?: LegacySolanaProvider };
  const provider = browserWindow.solflare ?? browserWindow.solana;
  if (!provider?.connect) return undefined;
  const listeners = new Set<(props: { accounts?: readonly WalletAccountLike[] }) => void>();
  let bridgeBound = false;
  let onAccountChanged: ((publicKey?: { toString(): string } | null) => void) | undefined;
  let onDisconnect: (() => void) | undefined;
  const wallet: StandardWalletLike = {
    name: provider.isSolflare ? 'Solflare' : provider.isPhantom ? 'Phantom' : 'Solana wallet',
    chains: ['solana:mainnet'],
    accounts: [],
    features: {
      'standard:connect': {
        connect: async () => {
          const result = await provider.connect();
          const address = result.publicKey?.toString();
          const accounts = address ? [{ address, chains: ['solana:mainnet'] }] : [];
          wallet.accounts = accounts;
          for (const listener of listeners) listener({ accounts });
          return { accounts };
        }
      },
      ...(provider.signTransaction
        ? {
            'solana:signTransaction': {
              signTransaction: async ({ transaction }: { transaction: Uint8Array }) => {
                const signed = await provider.signTransaction!(Transaction.from(transaction));
                return [{ signedTransaction: new Uint8Array(signed.serialize({ requireAllSignatures: false, verifySignatures: false })) }];
              }
            }
          }
        : {}),
      'standard:events': {
        on: (event: 'change', listener: (props: { accounts?: readonly WalletAccountLike[] }) => void) => {
          if (event !== 'change') return () => undefined;
          listeners.add(listener);
          if (!bridgeBound) {
            bridgeBound = true;
            onAccountChanged = (publicKey?: { toString(): string } | null) => {
              const address = publicKey?.toString();
              wallet.accounts = address ? [{ address, chains: ['solana:mainnet'] }] : [];
              for (const subscriber of listeners) subscriber({ accounts: wallet.accounts });
            };
            onDisconnect = () => onAccountChanged?.(null);
            provider.on?.('accountChanged', onAccountChanged);
            provider.on?.('disconnect', onDisconnect);
          }
          return () => {
            listeners.delete(listener);
            if (listeners.size === 0 && bridgeBound) {
              if (onAccountChanged) provider.removeListener?.('accountChanged', onAccountChanged);
              if (onDisconnect) provider.removeListener?.('disconnect', onDisconnect);
              onAccountChanged = undefined;
              onDisconnect = undefined;
              bridgeBound = false;
            }
          };
        }
      }
    }
  };
  return wallet;
}

/** Discover Wallet Standard wallets only in a browser; SSR returns an empty list. */
export async function discoverWallets(): Promise<readonly StandardWalletLike[]> {
  if (!isBrowser()) return [];
  try {
    const standardApp = await import("@wallet-standard/app");
    const wallets = standardApp.getWallets().get();
    const compatible = wallets as unknown as readonly StandardWalletLike[];
    if (compatible.some(isSolanaCompatible)) return compatible;
    const fallback = legacyWallet();
    return fallback ? [...compatible, fallback] : compatible;
  } catch {
    // The app can run without the optional Wallet Standard package or without wallets.
    return [];
  }
}

export async function findWallet(name?: string): Promise<StandardWalletLike | undefined> {
  const wallets = (await discoverWallets()).filter(isSolanaCompatible);
  return name ? wallets.find((wallet) => wallet.name === name) : wallets[0];
}

/** Return the first account without requesting authorization or signing. */
export async function getReadOnlyWallet(name?: string): Promise<WalletSelection | null> {
  const wallet = await findWallet(name);
  const account = wallet?.accounts?.[0];
  return wallet && account ? { wallet, account } : null;
}

/** Request wallet authorization only when the caller explicitly asks to connect. */
export async function connectWallet(name?: string, timeoutMs = 15_000): Promise<WalletSelection | null> {
  const wallet = await findWallet(name);
  const connect = wallet?.features?.["standard:connect"] as ConnectFeature | undefined;
  if (!wallet || !connect?.connect) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Wallet connection timed out. Unlock Phantom/Solflare and try again.'));
    }, timeoutMs);
  });
  try {
    const result = await Promise.race([connect.connect(), timeoutPromise]);
    const account = result.accounts.find((candidate) =>
      (candidate.chains ?? []).some((chain) => chain === 'solana' || chain.startsWith('solana:'))
    );
    if (!account) {
      throw new Error('Wallet connection did not approve a Solana account.');
    }
    return { wallet, account };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function hasWalletFeature(wallet: StandardWalletLike, feature: string): boolean {
  return Boolean(wallet.features && feature in wallet.features);
}

export function walletAddress(selection: WalletSelection | null): string | null {
  return selection?.account.address ?? null;
}

export function toPublicKey(address: string): PublicKey {
  return new PublicKey(address);
}
