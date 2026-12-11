'use client';

import type { MutableRefObject } from 'react';
import { CLUSTERS, explorerTxUrl, type PendingSend, type SendStage, type SolanaCluster, type SplSendReceipt } from '../../lib/solana/send-flow';
import type { TokenVerificationResult, VerificationStatus } from '../../lib/handshake-service';
import type { WalletSelection } from '../../lib/solana/wallet';
import type { WorkspaceMode } from '../../hooks/useMintInspection';
import { PRESETS, SEND_STAGE_COPY } from '../../lib/handshake-content';
import { copyTextSafe, formatUsd, shorten } from '../../lib/format';

interface TransferFormCardProps {
  mode: WorkspaceMode;
  wallet: WalletSelection | null;
  walletError: string | null;
  mint: string;
  activeMint: string;
  mintRef: MutableRefObject<string>;
  amount: string;
  amountError: string | null;
  estimatedUsd: number | null;
  inputError: string | null;
  checking: boolean;
  status: VerificationStatus;
  statusLabel: string;
  result: TokenVerificationResult | null;
  verifiedMint: string | null;
  copiedKey: string | null;
  solanaPayUri: string | null;
  recipient: string;
  recipientError: string | null;
  cluster: SolanaCluster;
  ackKey: string | null;
  selectedRpcWarning: string | null;
  selectedRpcRiskKey: string | null;
  inspectedForSend: boolean;
  needsAck: boolean;
  riskAck: boolean;
  ackReasons: string[];
  sendStage: SendStage | null;
  sending: boolean;
  sendBlockers: string[];
  sendError: string | null;
  pendingSend: PendingSend | null;
  pendingNote: string | null;
  checkingPending: boolean;
  receipt: SplSendReceipt | null;
  onMintChange: (value: string) => void;
  onAmountChange: (value: string) => void;
  onInspect: (targetMint: string) => void;
  onClear: () => void;
  onInputError: (message: string | null) => void;
  onRecipientChange: (value: string) => void;
  onClusterChange: (cluster: SolanaCluster) => void;
  onRiskAckToggle: (checked: boolean) => void;
  onSend: () => void;
  onCheckPendingSend: () => void;
  onMarkCopied: (key: string) => void;
}

export function TransferFormCard({
  mode,
  wallet,
  walletError,
  mint,
  activeMint,
  mintRef,
  amount,
  amountError,
  estimatedUsd,
  inputError,
  checking,
  status,
  statusLabel,
  result,
  verifiedMint,
  copiedKey,
  solanaPayUri,
  recipient,
  recipientError,
  cluster,
  selectedRpcWarning,
  inspectedForSend,
  needsAck,
  riskAck,
  ackReasons,
  sendStage,
  sending,
  sendBlockers,
  sendError,
  pendingSend,
  pendingNote,
  checkingPending,
  receipt,
  onMintChange,
  onAmountChange,
  onInspect,
  onClear,
  onInputError,
  onRecipientChange,
  onClusterChange,
  onRiskAckToggle,
  onSend,
  onCheckPendingSend,
  onMarkCopied
}: TransferFormCardProps) {
  const modeTitle =
    mode === 'inspect' ? 'Check any Solana mint' : mode === 'send' ? 'Send verified assets' : 'Receive assets';

  return (
    <div className={`form-card mode-${mode}`}>
      <div className="card-heading">
        <div className="card-heading-left">
          <p className="card-kicker">
            PRE-SIGN INPUT · {mode.toUpperCase()} <span className="source-inline-tag">Solana mainnet · CoinGecko</span>
          </p>
          <h2>{modeTitle}</h2>
        </div>
        <span className={`connection-state ${wallet ? 'is-connected' : ''}`}>
          <span className="status-dot" />
          {wallet ? 'Wallet connected' : 'No wallet connected'}
        </span>
      </div>

      {walletError && (
        <p role="alert" className="wallet-error">
          {walletError}
        </p>
      )}

      <label htmlFor="mint">
        Solana mint address<span className="required">*</span>
      </label>
      <div className="mint-action-row">
        <div className={`address-field ${mint ? 'has-clear' : ''}`}>
          <input
            id="mint"
            value={mint}
            onChange={(event) => {
              const value = event.target.value;
              mintRef.current = value;
              onMintChange(value);
            }}
            placeholder="Paste any Solana token mint address (real or suspicious copycat)"
            autoComplete="off"
            spellCheck="false"
            aria-describedby="mint-note"
          />
          <div className="field-actions">
            <button
              type="button"
              className="mini-btn"
              onClick={async () => {
                try {
                  const clip = await navigator.clipboard.readText();
                  if (clip) {
                    mintRef.current = clip.trim();
                    onMintChange(clip.trim());
                  }
                } catch {
                  onInputError('Clipboard paste unavailable — paste with Ctrl+V / Cmd+V.');
                }
              }}
            >
              Paste
            </button>
            {mint && (
              <button type="button" className="mini-btn" onClick={onClear}>
                Clear
              </button>
            )}
          </div>
        </div>

        <button className="primary-button inspect-inline-btn" onClick={() => onInspect(mint)} disabled={!mint.trim() || checking}>
          {checking ? 'Inspecting…' : 'Inspect this mint'}
          <span aria-hidden="true">→</span>
        </button>
      </div>

      {inputError && (
        <p role="alert" className="input-error">
          {inputError}
        </p>
      )}

      <div className="preset-row" id="mint-note" aria-label="Sample mints">
        <span className="preset-label">Samples:</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={`preset-chip ${activeMint === preset.mint ? 'active' : ''} ${preset.caution ? 'preset-caution' : ''}`}
            onClick={() => onInspect(preset.mint)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {mode === 'send' && (
        <>
          <div className="send-horizontal-grid">
            <div className="send-amount-wrap">
              <div className="amount-label-row">
                <label htmlFor="amount">Transfer amount</label>
                {estimatedUsd !== null && <span className="est-inline">≈ {formatUsd(estimatedUsd)}</span>}
              </div>
              <input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => onAmountChange(event.target.value)}
                placeholder="0.00"
              />
              {amountError && (
                <p role="alert" className="input-error">
                  {amountError}
                </p>
              )}
            </div>

            <div className="send-recipient-wrap">
              <label htmlFor="recipient">
                Recipient wallet address<span className="required">*</span>
              </label>
              <input
                id="recipient"
                value={recipient}
                onChange={(event) => onRecipientChange(event.target.value)}
                placeholder="Paste exact recipient wallet"
                autoComplete="off"
                spellCheck="false"
              />
              {recipientError && (
                <p role="alert" className="input-error">
                  {recipientError}
                </p>
              )}
            </div>

            <div className="send-cluster-wrap">
              <label htmlFor="cluster">Send on network</label>
              <select id="cluster" value={cluster} onChange={(event) => onClusterChange(event.target.value as SolanaCluster)}>
                {(Object.keys(CLUSTERS) as SolanaCluster[]).map((key) => (
                  <option key={key} value={key}>
                    {CLUSTERS[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cluster === 'devnet' && (
            <p className="field-hint">Signal Card evidence always comes from Solana mainnet; devnet mints usually show Unknown.</p>
          )}

          <div className="context-panel">
            <div className="context-inline-summary">
              <span className="context-panel-title">PRE-SIGN GUARD</span>
              <span>
                Matches exact mint, checks active Mint/Freeze &amp; Token-2022 permanent delegates, and verifies every
                compiled message byte before wallet signing.
                {estimatedUsd !== null && estimatedUsd >= 500 && status !== 'Genuine' ? (
                  <>
                    {' '}
                    <strong>Warning: High transfer estimate (~{formatUsd(estimatedUsd)}) on an unverified mint.</strong>
                  </>
                ) : null}
              </span>
            </div>

            {inspectedForSend && needsAck && (
              <div className="risk-gate" role="group" aria-label="Risk confirmation">
                <p>
                  <strong>{statusLabel}.</strong> Review before sending:
                </p>
                <ul>
                  {ackReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <label className="ack-row">
                  <input type="checkbox" checked={riskAck} onChange={(event) => onRiskAckToggle(event.target.checked)} />
                  <span>I reviewed these warnings and still want to send this token.</span>
                </label>
              </div>
            )}

            {selectedRpcWarning && !inspectedForSend && <p className="input-error">{selectedRpcWarning}</p>}

            <div className="send-action-row">
              <button
                type="button"
                className="primary-button send-button"
                onClick={onSend}
                disabled={sendBlockers.length > 0 || sending}
              >
                {sending && sendStage ? SEND_STAGE_COPY[sendStage] : 'Sign and send transfer'}
                <span aria-hidden="true">→</span>
              </button>
              {!sending && sendBlockers.length > 0 && <p className="field-hint send-blocker-hint">{sendBlockers[0]}</p>}
            </div>

            {sendError && (
              <p role="alert" className="input-error">
                {sendError}
              </p>
            )}
            {pendingSend && (
              <div className="receipt" role="status" aria-label="Pending transfer">
                <p className="context-panel-title">Earlier transfer not yet confirmed</p>
                <p>
                  {pendingSend.amountUi} {shorten(pendingSend.mint)} to <code>{pendingSend.recipient}</code> on{' '}
                  {CLUSTERS[pendingSend.cluster].label}. Sending is paused until its outcome is known.
                </p>
                <dl>
                  <dt>Signature</dt>
                  <dd>
                    <code>{pendingSend.signature}</code>
                  </dd>
                </dl>
                <a href={explorerTxUrl(pendingSend.signature, pendingSend.cluster)} target="_blank" rel="noreferrer noopener">
                  View on Solana Explorer ↗
                </a>
                <button type="button" className="mini-btn" onClick={onCheckPendingSend} disabled={checkingPending}>
                  {checkingPending ? 'Checking…' : 'Check transfer status'}
                </button>
              </div>
            )}
            {pendingNote && (
              <p className="field-hint" role="status">
                {pendingNote}
              </p>
            )}
            {receipt && (
              <div className="receipt" role="status" aria-label="Transfer receipt">
                <p className="context-panel-title">Transfer confirmed</p>
                <dl>
                  <dt>Amount</dt>
                  <dd>
                    {receipt.amountUi} {receipt.mint === activeMint && result?.symbol ? result.symbol : shorten(receipt.mint)}
                  </dd>
                  <dt>Recipient</dt>
                  <dd>
                    <code>{receipt.recipient}</code>
                  </dd>
                  <dt>Network</dt>
                  <dd>{CLUSTERS[receipt.cluster].label}</dd>
                  <dt>Signature</dt>
                  <dd>
                    <code>{receipt.signature}</code>
                  </dd>
                </dl>
                <a href={receipt.explorerUrl} target="_blank" rel="noreferrer noopener">
                  View on Solana Explorer ↗
                </a>
              </div>
            )}
          </div>
        </>
      )}

      {mode === 'receive' && (
        <>
          <div className="amount-row">
            <div>
              <label htmlFor="amount">Transfer amount (optional)</label>
              <input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => onAmountChange(event.target.value)}
                placeholder="0.00"
              />
              {amountError && (
                <p role="alert" className="input-error">
                  {amountError}
                </p>
              )}
            </div>
            <div>
              <label>Estimated value</label>
              <div className="read-only">{estimatedUsd !== null ? `~${formatUsd(estimatedUsd)}` : '—'}</div>
            </div>
          </div>

          <div className="context-panel">
            <p className="context-panel-title">Solana Pay Request URI</p>
            {solanaPayUri ? (
              <div className="pay-uri-box">
                <code title={solanaPayUri}>{solanaPayUri}</code>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={async () => {
                    if (await copyTextSafe(solanaPayUri)) onMarkCopied('pay-uri');
                  }}
                >
                  {copiedKey === 'pay-uri' ? 'Copied ✓' : 'Copy URI'}
                </button>
              </div>
            ) : (
              <p className="checklist-inline">
                {!wallet
                  ? 'Connect a Solana wallet to choose the receive recipient.'
                  : verifiedMint !== mint.trim()
                    ? 'Inspect this mint and confirm both authority checks before generating a verified request URI.'
                    : amountError ?? 'Enter a valid mint address above to generate a Solana Pay URI.'}
              </p>
            )}
          </div>
        </>
      )}

      <p className="privacy">
        <i aria-hidden="true">i</i>
        <span>Your mint is sent only to the verification endpoint. Transfers are signed in your wallet; no private key ever leaves it.</span>
      </p>
    </div>
  );
}
