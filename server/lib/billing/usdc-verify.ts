import {
  Connection,
  PublicKey,
  type ParsedInstruction,
  type ParsedTransactionWithMeta,
  type PartiallyDecodedInstruction
} from '@solana/web3.js';
import { getAssociatedTokenAddressSync } from '@solana/spl-token';

const MEMO_PROGRAM_IDS = new Set([
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
  'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo'
]);

const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

export interface VerifyUsdcParams {
  rpcUrl?: string;
  signature: string;
  expectedSender: string;
  treasury: string;
  usdcMint: string;
  amountAtomic: number;
  expectedMemo: string;
}

export type VerifyUsdcResult =
  | { ok: true; blockTimeMs: number | null }
  | { ok: false; code: string; message: string };

function isParsedInstruction(ix: ParsedInstruction | PartiallyDecodedInstruction): ix is ParsedInstruction {
  return 'parsed' in ix;
}

function extractMemo(ix: ParsedInstruction | PartiallyDecodedInstruction): string | null {
  if (!MEMO_PROGRAM_IDS.has(ix.programId.toBase58())) return null;
  if (isParsedInstruction(ix)) {
    return typeof ix.parsed === 'string' ? ix.parsed.trim() : null;
  }
  return null;
}

export async function verifyUsdcTransferOnChain(params: VerifyUsdcParams): Promise<VerifyUsdcResult> {
  const rpcUrl = params.rpcUrl ?? process.env.SOLANA_MAINNET_RPC_URL ?? 'https://api.mainnet-beta.solana.com';

  let tx: ParsedTransactionWithMeta | null;
  try {
    const connection = new Connection(rpcUrl, 'confirmed');
    tx = await connection.getParsedTransaction(params.signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0
    });
  } catch {
    return { ok: false, code: 'rpc_unavailable', message: 'Unable to reach Solana RPC to verify transaction.' };
  }

  return verifyParsedUsdcTransaction(tx, params);
}

export function verifyParsedUsdcTransaction(
  tx: ParsedTransactionWithMeta | null,
  params: Omit<VerifyUsdcParams, 'rpcUrl' | 'signature'>
): VerifyUsdcResult {
  if (!tx) {
    return { ok: false, code: 'tx_not_found', message: 'Confirmed transaction was not found yet.' };
  }
  if (tx.meta?.err) {
    return { ok: false, code: 'tx_failed', message: 'On-chain transaction failed.' };
  }

  const signers = new Set(
    tx.transaction.message.accountKeys.filter((k) => k.signer).map((k) => k.pubkey.toBase58())
  );
  if (!signers.has(params.expectedSender)) {
    return { ok: false, code: 'wrong_sender', message: 'Transaction was not signed by the authenticated wallet.' };
  }

  const treasuryAta = getAssociatedTokenAddressSync(
    new PublicKey(params.usdcMint),
    new PublicKey(params.treasury),
    true
  ).toBase58();

  const treasuryAtaIndex = tx.transaction.message.accountKeys.findIndex(
    (k) => k.pubkey.toBase58() === treasuryAta
  );
  if (treasuryAtaIndex === -1) {
    return {
      ok: false,
      code: 'treasury_ata_missing',
      message: 'Transaction did not touch the treasury USDC associated token account.'
    };
  }

  const allInstructions: Array<ParsedInstruction | PartiallyDecodedInstruction> = [
    ...tx.transaction.message.instructions,
    ...(tx.meta?.innerInstructions?.flatMap((inner) => inner.instructions) ?? [])
  ];

  let memoMatched = false;
  let transferMatched = false;

  for (const ix of allInstructions) {
    const memo = extractMemo(ix);
    if (memo === params.expectedMemo) memoMatched = true;

    if (ix.programId.toBase58() === TOKEN_PROGRAM_ID && isParsedInstruction(ix)) {
      const parsed = ix.parsed as { type?: string; info?: Record<string, unknown> } | undefined;
      if (!parsed || (parsed.type !== 'transferChecked' && parsed.type !== 'transfer')) continue;
      const info = parsed.info ?? {};
      const dest = typeof info.destination === 'string' ? info.destination : '';
      const authority = typeof info.authority === 'string' ? info.authority : '';
      const mint = typeof info.mint === 'string' ? info.mint : '';
      if (dest !== treasuryAta || authority !== params.expectedSender) continue;
      if (parsed.type === 'transferChecked' && mint !== params.usdcMint) continue;

      const rawAmount =
        parsed.type === 'transferChecked'
          ? Number((info.tokenAmount as { amount?: string } | undefined)?.amount ?? 0)
          : Number(info.amount ?? 0);
      if (Number.isFinite(rawAmount) && rawAmount >= params.amountAtomic) {
        transferMatched = true;
      }
    }
  }

  if (!memoMatched) {
    return { ok: false, code: 'missing_memo', message: 'Transaction is missing the expected Handshake checkout memo.' };
  }
  if (!transferMatched) {
    return {
      ok: false,
      code: 'insufficient_amount',
      message: 'Transaction did not transfer the required Mainnet USDC amount to treasury.'
    };
  }

  const preEntry = tx.meta?.preTokenBalances?.find(
    (b) => b.accountIndex === treasuryAtaIndex && b.mint === params.usdcMint
  );
  const postEntry = tx.meta?.postTokenBalances?.find(
    (b) => b.accountIndex === treasuryAtaIndex && b.mint === params.usdcMint
  );
  if (!postEntry) {
    return { ok: false, code: 'balance_delta_insufficient', message: 'Treasury USDC ATA post-balance was missing.' };
  }
  const preAmount = BigInt(preEntry?.uiTokenAmount?.amount ?? '0');
  const postAmount = BigInt(postEntry.uiTokenAmount?.amount ?? '0');
  if (postAmount - preAmount < BigInt(params.amountAtomic)) {
    return { ok: false, code: 'balance_delta_insufficient', message: 'Treasury USDC balance delta was insufficient.' };
  }

  const blockTimeMs = typeof tx.blockTime === 'number' && Number.isFinite(tx.blockTime) ? tx.blockTime * 1000 : null;
  return { ok: true, blockTimeMs };
}
