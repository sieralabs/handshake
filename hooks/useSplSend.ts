'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Connection, PublicKey } from '@solana/web3.js';
import type { WalletSelection } from '../lib/solana/wallet';
import {
  CLUSTERS,
  MAINNET_ONLY_SIGNAL_REASON,
  SendFlowError,
  UNCONFIRMED_AUTHORITIES_REASON,
  authoritiesConfirmedRevoked,
  executeSplSend,
  fetchMintInfo,
  parseRecipient,
  reconcilePendingSend,
  requiresRiskAcknowledgement,
  rpcUrlFor,
  walletCanSign,
  type PendingSend,
  type SendStage,
  type SolanaCluster,
  type SplSendReceipt
} from '../lib/solana/send-flow';
import type { TokenVerificationResult, VerificationStatus } from '../lib/handshake-service';
import { PENDING_SEND_STORAGE_KEY, SELECTED_RPC_PERMANENT_DELEGATE_WARNING } from '../lib/handshake-content';

async function runWithCrossTabSendLock(task: () => Promise<void>, onContended: () => void): Promise<void> {
  const lockManager = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (lockManager?.request) {
    await lockManager.request('handshake.spl.send.v1', { ifAvailable: true }, async (lock) => {
      if (!lock) {
        onContended();
        return;
      }
      await task();
    });
    return;
  }
  await task();
}

function readPendingSend(): PendingSend | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PENDING_SEND_STORAGE_KEY) ?? 'null') as PendingSend | null;
    return parsed && typeof parsed.signature === 'string' && parsed.cluster in CLUSTERS ? parsed : null;
  } catch {
    return null;
  }
}

interface UseSplSendOptions {
  wallet: WalletSelection | null;
  mint: string;
  normalizedAmount: string;
  amountError: string | null;
  result: TokenVerificationResult | null;
  status: VerificationStatus;
  checking: boolean;
  hasSignal: boolean;
  statusText: string;
}

export function useSplSend({
  wallet,
  mint,
  normalizedAmount,
  amountError,
  result,
  status,
  checking,
  hasSignal,
  statusText
}: UseSplSendOptions) {
  const [recipient, setRecipient] = useState('');
  const [cluster, setCluster] = useState<SolanaCluster>('mainnet-beta');
  const [riskAckKey, setRiskAckKey] = useState<string | null>(null);
  const [selectedRpcWarning, setSelectedRpcWarning] = useState<string | null>(null);
  const [selectedRpcRiskAckKey, setSelectedRpcRiskAckKey] = useState<string | null>(null);
  const [sendStage, setSendStage] = useState<SendStage | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SplSendReceipt | null>(null);
  const [pendingSend, setPendingSend] = useState<PendingSend | null>(null);
  const [pendingNote, setPendingNote] = useState<string | null>(null);
  const [checkingPending, setCheckingPending] = useState(false);
  const sendingRef = useRef(false);

  function resetSend() {
    setRiskAckKey(null);
    setSelectedRpcWarning(null);
    setSelectedRpcRiskAckKey(null);
    setSendError(null);
    setReceipt(null);
  }

  useEffect(() => {
    setPendingSend(readPendingSend());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === PENDING_SEND_STORAGE_KEY) setPendingSend(readPendingSend());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function storePendingSend(next: PendingSend | null) {
    setPendingSend(next);
    try {
      if (next) window.localStorage.setItem(PENDING_SEND_STORAGE_KEY, JSON.stringify(next));
      else window.localStorage.removeItem(PENDING_SEND_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }

  async function checkPendingSend() {
    if (!pendingSend || checkingPending) return;
    const targetSignature = pendingSend.signature;
    setCheckingPending(true);
    setPendingNote(null);
    try {
      const outcome = await reconcilePendingSend(new Connection(rpcUrlFor(pendingSend.cluster), 'confirmed'), pendingSend);
      if (outcome === 'pending') {
        setPendingNote('The earlier transfer is still pending. Check again shortly.');
        return;
      }
      const latestStored = readPendingSend();
      if (!latestStored || latestStored.signature === targetSignature) {
        try {
          if (latestStored?.signature === targetSignature) window.localStorage.removeItem(PENDING_SEND_STORAGE_KEY);
        } catch {
          // Ignore storage errors.
        }
        setPendingSend((prev) => (prev?.signature === targetSignature ? null : prev));
      } else {
        setPendingSend(latestStored);
      }
      setPendingNote(
        outcome === 'confirmed'
          ? 'The earlier transfer confirmed on-chain. Do not send it again.'
          : outcome === 'failed'
            ? 'The earlier transfer failed on-chain; nothing moved. You can send again.'
            : 'No record of the earlier transfer was found and its blockhash has expired, so it can no longer land. Confirm on the explorer that your balance did not move before sending again.'
      );
    } catch {
      setPendingNote('Could not reach the network to check the earlier transfer. Try again.');
    } finally {
      setCheckingPending(false);
    }
  }

  const recipientTrimmed = recipient.trim();
  const recipientError = useMemo(() => {
    if (!recipientTrimmed) return null;
    try {
      const key = parseRecipient(recipientTrimmed);
      if (key.toBase58() === mint.trim()) return 'The recipient is the token mint address, not a wallet.';
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Enter a valid Solana wallet address.';
    }
  }, [recipientTrimmed, mint]);

  const inspectedForSend = hasSignal && !checking && Boolean(result);
  const ackKey = inspectedForSend ? `${mint.trim()}|${result?.status ?? ''}|${result?.checkedAt ?? ''}` : null;
  const selectedRpcRiskKey = ackKey === null ? null : `${ackKey}|${cluster}`;
  const cardRiskAck = ackKey !== null && riskAckKey === ackKey;
  const selectedRpcRiskAck = selectedRpcRiskKey !== null && selectedRpcRiskAckKey === selectedRpcRiskKey;
  const checkCodes = result?.checks?.map((check) => check.code) ?? [];
  const cardNeedsAck = requiresRiskAcknowledgement(result?.status, checkCodes, cluster);
  const needsAck = cardNeedsAck || selectedRpcWarning !== null;
  const riskAck = (!cardNeedsAck || cardRiskAck) && (!selectedRpcWarning || selectedRpcRiskAck);
  const ackReasons = [
    ...(cluster !== 'mainnet-beta' ? [MAINNET_ONLY_SIGNAL_REASON] : []),
    ...(result?.status === 'Genuine' && !authoritiesConfirmedRevoked(checkCodes) ? [UNCONFIRMED_AUTHORITIES_REASON] : []),
    ...(result?.riskReasons ?? []),
    ...(selectedRpcWarning ? [selectedRpcWarning] : [])
  ];
  if (status !== 'Genuine' && !result?.riskReasons?.length) ackReasons.push(statusText);

  const amountPositive = Boolean(normalizedAmount) && !amountError && Number(normalizedAmount) > 0;
  const sendBlockers = [
    pendingSend ? 'Check the earlier transfer below before sending again.' : null,
    !wallet ? 'Connect a wallet.' : null,
    wallet && !walletCanSign(wallet) ? 'The connected wallet cannot sign transactions.' : null,
    !recipientTrimmed ? 'Enter a recipient address.' : recipientError,
    !amountPositive ? 'Enter an amount greater than zero.' : null,
    !inspectedForSend ? 'Inspect this mint first.' : null,
    inspectedForSend && needsAck && !riskAck ? 'Confirm the warnings above to continue.' : null
  ].filter((item): item is string => Boolean(item));
  const sending = sendStage !== null;

  async function send() {
    if (!wallet || sendBlockers.length > 0 || sending || sendingRef.current) return;
    sendingRef.current = true;
    try {
      await runWithCrossTabSendLock(
        async () => {
          const stored = readPendingSend();
          if (stored) {
            setPendingSend(stored);
            return;
          }
          setSendError(null);
          setReceipt(null);
          setPendingNote(null);
          setSendStage('preparing');
          try {
            const connection = new Connection(rpcUrlFor(cluster), 'confirmed');
            try {
              const selectedMint = await fetchMintInfo(connection, new PublicKey(mint.trim()));
              if (selectedMint.permanentDelegate && !selectedRpcRiskAck) {
                setSelectedRpcWarning(SELECTED_RPC_PERMANENT_DELEGATE_WARNING);
                setSendStage(null);
                return;
              }
            } catch (error) {
              setSendStage(null);
              setSendError(
                error instanceof Error ? error.message : 'The selected network could not verify this mint. Nothing was sent.'
              );
              return;
            }
            const latestPending = readPendingSend();
            if (latestPending) {
              setPendingSend(latestPending);
              setSendStage(null);
              return;
            }
            const next = await executeSplSend({
              connection,
              selection: wallet,
              cluster,
              recipient: recipientTrimmed,
              mint: mint.trim(),
              amount: normalizedAmount,
              riskAcknowledged: selectedRpcWarning !== null && selectedRpcRiskAck,
              onStage: setSendStage,
              onPending: storePendingSend
            });
            setReceipt(next);
          } catch (error) {
            if (error instanceof SendFlowError && error.pending) storePendingSend(error.pending);
            if (error instanceof SendFlowError && error.code === 'permanent_delegate_risk') {
              setSelectedRpcWarning(SELECTED_RPC_PERMANENT_DELEGATE_WARNING);
              setSelectedRpcRiskAckKey(null);
            } else {
              setSendError(
                error instanceof SendFlowError
                  ? error.message
                  : 'The transfer could not be completed. No funds moved unless a signature is shown.'
              );
            }
          } finally {
            setSendStage(null);
          }
        },
        () => {
          setSendError(
            'Another transfer is currently in progress in another tab. Wait for it to finish before sending again.'
          );
        }
      );
    } finally {
      sendingRef.current = false;
    }
  }

  return {
    recipient,
    setRecipient,
    recipientError,
    cluster,
    setCluster,
    ackKey,
    setRiskAckKey,
    selectedRpcWarning,
    selectedRpcRiskKey,
    setSelectedRpcRiskAckKey,
    sendStage,
    sending,
    sendError,
    receipt,
    pendingSend,
    pendingNote,
    checkingPending,
    inspectedForSend,
    needsAck,
    riskAck,
    ackReasons,
    sendBlockers,
    send,
    checkPendingSend,
    resetSend
  };
}
