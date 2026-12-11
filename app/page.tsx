'use client';

import { useRef } from 'react';
import { Navbar } from '../components/navbar/Navbar';
import { HeroSection } from '../components/hero/HeroSection';
import { WorkspaceSection } from '../components/workspace/WorkspaceSection';
import { PricingSection } from '../components/pricing/PricingSection';
import { TeamsAndFaqFooter } from '../components/faq-footer/TeamsAndFaqFooter';
import { useWalletConnection } from '../hooks/useWalletConnection';
import { useMintInspection } from '../hooks/useMintInspection';
import { useSplSend } from '../hooks/useSplSend';

export default function Home() {
  const resetSendRef = useRef<() => void>(() => {});
  const { wallet, connecting, walletError, connect } = useWalletConnection();

  const inspection = useMintInspection({
    wallet,
    onResetSend: () => resetSendRef.current()
  });

  const splSend = useSplSend({
    wallet,
    mint: inspection.mint,
    normalizedAmount: inspection.normalizedAmount,
    amountError: inspection.amountError,
    result: inspection.result,
    status: inspection.status,
    checking: inspection.checking,
    hasSignal: inspection.hasSignal,
    statusText: inspection.statusCopy.text
  });
  resetSendRef.current = splSend.resetSend;

  return (
    <main className="shell" id="top" data-legacy-empty="No blockchain lookup has run">
      <Navbar wallet={wallet} connecting={connecting} onConnect={connect} />
      <HeroSection />
      <WorkspaceSection
        mode={inspection.mode}
        recent={inspection.recent}
        wallet={wallet}
        walletError={walletError}
        mint={inspection.mint}
        activeMint={inspection.activeMint}
        mintRef={inspection.mintRef}
        amount={inspection.amount}
        amountError={inspection.amountError}
        estimatedUsd={inspection.estimatedUsd}
        inputError={inspection.inputError}
        checking={inspection.checking}
        status={inspection.status}
        statusCopy={inspection.statusCopy}
        result={inspection.result}
        verifiedMint={inspection.verifiedMint}
        copiedKey={inspection.copiedKey}
        solanaPayUri={inspection.solanaPayUri}
        recipient={splSend.recipient}
        recipientError={splSend.recipientError}
        cluster={splSend.cluster}
        ackKey={splSend.ackKey}
        selectedRpcWarning={splSend.selectedRpcWarning}
        selectedRpcRiskKey={splSend.selectedRpcRiskKey}
        inspectedForSend={splSend.inspectedForSend}
        needsAck={splSend.needsAck}
        riskAck={splSend.riskAck}
        ackReasons={splSend.ackReasons}
        sendStage={splSend.sendStage}
        sending={splSend.sending}
        sendBlockers={splSend.sendBlockers}
        sendError={splSend.sendError}
        pendingSend={splSend.pendingSend}
        pendingNote={splSend.pendingNote}
        checkingPending={splSend.checkingPending}
        receipt={splSend.receipt}
        state={inspection.state}
        hasSignal={inspection.hasSignal}
        freshLabel={inspection.freshLabel}
        freshnessStateClass={inspection.freshnessStateClass}
        imgFailed={inspection.imgFailed}
        scoreValue={inspection.scoreValue}
        ringRadius={inspection.ringRadius}
        ringCircumference={inspection.ringCircumference}
        ringDashOffset={inspection.ringDashOffset}
        sparklineGeometry={inspection.sparklineGeometry}
        positiveChecks={inspection.positiveChecks}
        riskFlags={inspection.riskFlags}
        summaryText={inspection.summaryText}
        toast={inspection.toast}
        onModeChange={inspection.setMode}
        onMintChange={(value) => {
          inspection.setMint(value);
          inspection.setInputError(null);
          inspection.invalidateInspection();
        }}
        onAmountChange={(value) => {
          inspection.setAmount(value);
          splSend.resetSend();
        }}
        onInspect={(targetMint) => {
          inspection.setMint(targetMint);
          void inspection.runInspection(targetMint);
        }}
        onClear={inspection.clear}
        onInputError={inspection.setInputError}
        onRecipientChange={(value) => {
          splSend.setRecipient(value);
          splSend.resetSend();
        }}
        onClusterChange={(nextCluster) => {
          splSend.setCluster(nextCluster);
          splSend.resetSend();
        }}
        onRiskAckToggle={(checked) => {
          splSend.setRiskAckKey(checked ? splSend.ackKey : null);
          splSend.setSelectedRpcRiskAckKey(checked && splSend.selectedRpcWarning ? splSend.selectedRpcRiskKey : null);
        }}
        onSend={() => void splSend.send()}
        onCheckPendingSend={() => void splSend.checkPendingSend()}
        onMarkCopied={inspection.markCopied}
        onImageError={() => inspection.setImgFailed(true)}
        onShare={() => void inspection.share()}
      />
      <PricingSection />
      <TeamsAndFaqFooter />
    </main>
  );
}
