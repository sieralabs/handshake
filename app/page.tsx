'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '../components/navbar/Navbar';
import { HeroSection } from '../components/hero/HeroSection';
import { HowItWorksModal, SearchMintModal } from '../components/hero/HeroModals';
import { WorkspaceSection } from '../components/workspace/WorkspaceSection';
import { MarketExplorerSection } from '../components/explorer/MarketExplorerSection';
import { PricingSection } from '../components/pricing/PricingSection';
import { FaqAccordion, SiteFooter, TeamCtaBanner } from '../components/faq-footer/TeamsAndFaqFooter';
import { useWalletConnection } from '../hooks/useWalletConnection';
import { useMintInspection } from '../hooks/useMintInspection';
import { useSplSend } from '../hooks/useSplSend';

export default function Home() {
  const router = useRouter();
  const resetSendRef = useRef<() => void>(() => {});
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const redirectLegacyBookmark = () => {
      if (window.location.hash === '#rules' || window.location.hash === '#surfaces') {
        router.replace(`/architecture${window.location.hash}`);
      }
    };
    redirectLegacyBookmark();
    window.addEventListener('hashchange', redirectLegacyBookmark);
    return () => window.removeEventListener('hashchange', redirectLegacyBookmark);
  }, [router]);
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

  const inspectMint = (targetMint: string) => {
    const trimmed = targetMint.trim();
    if (trimmed !== inspection.mintRef.current) {
      inspection.invalidateInspection();
    }
    inspection.setMint(targetMint);
    void inspection.runInspection(targetMint);
  };

  return (
    <main className="shell" id="top" data-legacy-empty="No blockchain lookup has run">
      <Navbar wallet={wallet} connecting={connecting} onConnect={connect} onOpenSearch={() => setSearchOpen(true)} />
      <HeroSection onInspectMint={inspectMint} onOpenHowItWorks={() => setHowItWorksOpen(true)} />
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
        onInspect={inspectMint}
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
      <MarketExplorerSection onInspectMint={inspectMint} />
      <PricingSection />
      <TeamCtaBanner />
      <FaqAccordion />
      <SiteFooter />
      <HowItWorksModal
        open={howItWorksOpen}
        onClose={() => setHowItWorksOpen(false)}
        onInspectMint={inspectMint}
      />
      <SearchMintModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectMint={(mint) => {
          inspectMint(mint);
          document.getElementById('check')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />
    </main>
  );
}
