'use client';

import type { MutableRefObject } from 'react';
import './workspace.css';
import type { TokenVerificationResult, VerificationStatus } from '../../lib/handshake-service';
import type { SignalCheck } from '../../lib/signal-card';
import type { PendingSend, SendStage, SolanaCluster, SplSendReceipt } from '../../lib/solana/send-flow';
import type { WalletSelection } from '../../lib/solana/wallet';
import type { RecentEntry } from '../../lib/format';
import type { WorkspaceMode } from '../../hooks/useMintInspection';
import { TransferFormCard } from './TransferFormCard';
import { SignalCardPanel } from './SignalCardPanel';

interface WorkspaceSectionProps {
  mode: WorkspaceMode;
  recent: RecentEntry[];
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
  statusCopy: { label: string; text: string };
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
  state: 'loading' | 'genuine' | 'caution' | 'risk' | 'unknown' | 'empty';
  hasSignal: boolean;
  freshLabel: string;
  freshnessStateClass: string;
  imgFailed: boolean;
  scoreValue: number | null;
  ringRadius: number;
  ringCircumference: number;
  ringDashOffset: number;
  sparklineGeometry: {
    coords: string;
    min: number;
    max: number;
    first: number;
    last: number;
    count: number;
    changePct: number | null;
  } | null;
  positiveChecks: SignalCheck[];
  riskFlags: SignalCheck[];
  summaryText: string;
  toast: string | null;
  onModeChange: (mode: WorkspaceMode) => void;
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
  onImageError: () => void;
  onShare: () => void;
}

export function WorkspaceSection(props: WorkspaceSectionProps) {
  const stepOneActive = !props.hasSignal && !props.checking;
  const stepTwoActive = props.checking || (props.hasSignal && props.mode !== 'send');
  const stepThreeActive = props.mode === 'send' && props.hasSignal;

  return (
    <section className="workspace" id="check" aria-label="Signal card workspace">
      <div className="section-intro">
        <div>
          <p className="section-label">01 · TOKEN INSPECTOR &amp; SAFE SEND</p>
          <h2>real token or lookalike? verify before it moves.</h2>
        </div>
        <p className="section-helper">
          like checking a bank recipient&apos;s name before sending—verify mint identity, Token-2022 permanent delegates,
          and market telemetry in one place.
        </p>
      </div>

      <ol className="flow-stepper" aria-label="How to verify in 3 steps">
        <li className={`flow-step ${stepOneActive ? 'is-active' : 'is-done'}`}>
          <span className="flow-num">01</span>
          <div>
            <strong>Paste mint or pick sample</strong>
            <small>Check spoofed names &amp; Token-2022 clawbacks (no wallet needed)</small>
          </div>
        </li>
        <li className={`flow-step ${stepTwoActive ? 'is-active' : props.hasSignal ? 'is-done' : ''}`}>
          <span className="flow-num">02</span>
          <div>
            <strong>Read plain verdict &amp; proof</strong>
            <small>Genuine vs. Caution vs. Lookalike Risk with CoinGecko &amp; Solana RPC</small>
          </div>
        </li>
        <li className={`flow-step ${stepThreeActive ? 'is-active' : ''}`}>
          <span className="flow-num">03</span>
          <div>
            <strong>Confirm &amp; sign safely</strong>
            <small>Send or share Solana Pay URI only after verifying authorities</small>
          </div>
        </li>
      </ol>

      <div className="mode-bar">
        <div className="mode-switch" role="group" aria-label="Transfer mode">
          <button
            type="button"
            className={props.mode === 'inspect' ? 'active' : ''}
            onClick={() => props.onModeChange('inspect')}
            aria-pressed={props.mode === 'inspect'}
          >
            Inspect
          </button>
          <button
            type="button"
            className={props.mode === 'send' ? 'active' : ''}
            onClick={() => props.onModeChange('send')}
            aria-pressed={props.mode === 'send'}
          >
            Send
          </button>
          <button
            type="button"
            className={props.mode === 'receive' ? 'active' : ''}
            onClick={() => props.onModeChange('receive')}
            aria-pressed={props.mode === 'receive'}
          >
            Receive
          </button>
        </div>

        {props.recent.length > 0 && (
          <div className="recent-row" aria-label="Recent inspections">
            <span>Recent:</span>
            {props.recent.map((item) => (
              <button key={item.mint} type="button" className="recent-chip" onClick={() => props.onInspect(item.mint)}>
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="workspace-stack">
        <TransferFormCard
          mode={props.mode}
          wallet={props.wallet}
          walletError={props.walletError}
          mint={props.mint}
          activeMint={props.activeMint}
          mintRef={props.mintRef}
          amount={props.amount}
          amountError={props.amountError}
          estimatedUsd={props.estimatedUsd}
          inputError={props.inputError}
          checking={props.checking}
          status={props.status}
          statusLabel={props.statusCopy.label}
          result={props.result}
          verifiedMint={props.verifiedMint}
          copiedKey={props.copiedKey}
          solanaPayUri={props.solanaPayUri}
          recipient={props.recipient}
          recipientError={props.recipientError}
          cluster={props.cluster}
          ackKey={props.ackKey}
          selectedRpcWarning={props.selectedRpcWarning}
          selectedRpcRiskKey={props.selectedRpcRiskKey}
          inspectedForSend={props.inspectedForSend}
          needsAck={props.needsAck}
          riskAck={props.riskAck}
          ackReasons={props.ackReasons}
          sendStage={props.sendStage}
          sending={props.sending}
          sendBlockers={props.sendBlockers}
          sendError={props.sendError}
          pendingSend={props.pendingSend}
          pendingNote={props.pendingNote}
          checkingPending={props.checkingPending}
          receipt={props.receipt}
          onMintChange={props.onMintChange}
          onAmountChange={props.onAmountChange}
          onInspect={props.onInspect}
          onClear={props.onClear}
          onInputError={props.onInputError}
          onRecipientChange={props.onRecipientChange}
          onClusterChange={props.onClusterChange}
          onRiskAckToggle={props.onRiskAckToggle}
          onSend={props.onSend}
          onCheckPendingSend={props.onCheckPendingSend}
          onMarkCopied={props.onMarkCopied}
        />

        {props.checking || props.hasSignal ? (
          <SignalCardPanel
            mode={props.mode}
            state={props.state}
            hasSignal={props.hasSignal}
            checking={props.checking}
            freshLabel={props.freshLabel}
            freshnessStateClass={props.freshnessStateClass}
            activeMint={props.activeMint}
            result={props.result}
            statusCopy={props.statusCopy}
            imgFailed={props.imgFailed}
            copiedKey={props.copiedKey}
            scoreValue={props.scoreValue}
            ringRadius={props.ringRadius}
            ringCircumference={props.ringCircumference}
            ringDashOffset={props.ringDashOffset}
            sparklineGeometry={props.sparklineGeometry}
            positiveChecks={props.positiveChecks}
            riskFlags={props.riskFlags}
            summaryText={props.summaryText}
            toast={props.toast}
            onImageError={props.onImageError}
            onMarkCopied={props.onMarkCopied}
            onShare={props.onShare}
            onClear={props.onClear}
            onProceedToSend={() => {
              props.onModeChange('send');
              window.requestAnimationFrame(() => {
                document.getElementById('amount')?.focus();
              });
            }}
          />
        ) : (
          <p className="idle-standby-note" role="status">
            <span className="status-dot" aria-hidden="true" />
            Ready to inspect — paste any Solana mint or pick a sample above to view the full Signal Report below.
          </p>
        )}
      </div>
    </section>
  );
}
