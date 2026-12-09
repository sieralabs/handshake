'use client';

import { useEffect, useMemo, useState } from 'react';
import { connectWallet, walletAddress, type WalletSelection, type WalletAccountLike } from '../lib/solana/wallet';
import { handshakeService, type VerificationStatus } from '../lib/handshake-service';

const copy = {
  en: {
    brand: 'handshake', eyebrow: 'A safer way to move value', title: 'Know what you’re signing.', subtitle: 'Check a token address before you send or receive. Clear signals, no guesswork.', send: 'Send', receive: 'Receive', language: 'Bahasa Indonesia', wallet: 'Connect wallet', walletConnecting: 'Connecting…', walletConnected: 'Wallet connected', walletUnavailable: 'No compatible wallet found.', walletError: 'Wallet connection failed. Try again.', connected: 'Wallet not connected', addressLabel: 'Token or wallet address', addressPlaceholder: 'Paste a Solana address', amount: 'Amount', amountPlaceholder: '0.00', balance: 'Available balance', currency: 'Local currency', verify: 'Check address', checking: 'Checking…', reset: 'Clear check', note: 'A poisoned lookalike can share the same name and logo as a genuine token. Take a moment before confirming.', ready: 'Ready when you are', readyText: 'Enter an address to see what we can verify.', noResult: 'No blockchain lookup has run.', notConfigured: 'Connect a verification provider to check this address.', genuine: 'Genuine token', genuineText: 'This address matches the verified token identity.', lookalike: 'Lookalike risk', lookalikeText: 'This address may imitate a known token. Do not send until you confirm the mint address.', unknown: 'Unable to verify', unknownText: 'We could not confirm this address. No transaction was created.', footer: 'Built for careful transfers', privacy: 'Your address is only used for this check.'
  },
  id: {
    brand: 'handshake', eyebrow: 'Cara lebih aman untuk memindahkan aset', title: 'Ketahui apa yang Anda setujui.', subtitle: 'Periksa alamat token sebelum mengirim atau menerima. Sinyal yang jelas, tanpa tebak-tebakan.', send: 'Kirim', receive: 'Terima', language: 'English', wallet: 'Hubungkan dompet', walletConnecting: 'Menghubungkan…', walletConnected: 'Dompet terhubung', walletUnavailable: 'Dompet yang kompatibel tidak ditemukan.', walletError: 'Koneksi dompet gagal. Coba lagi.', connected: 'Dompet belum terhubung', addressLabel: 'Alamat token atau dompet', addressPlaceholder: 'Tempel alamat Solana', amount: 'Jumlah', amountPlaceholder: '0,00', balance: 'Saldo tersedia', currency: 'Mata uang lokal', verify: 'Periksa alamat', checking: 'Memeriksa…', reset: 'Hapus pemeriksaan', note: 'Token tiruan berbahaya dapat memiliki nama dan logo yang sama dengan token asli. Periksa kembali sebelum mengonfirmasi.', ready: 'Siap kapan saja', readyText: 'Masukkan alamat untuk melihat apa yang dapat kami verifikasi.', noResult: 'Belum ada pemeriksaan blockchain.', notConfigured: 'Hubungkan penyedia verifikasi untuk memeriksa alamat ini.', genuine: 'Token asli', genuineText: 'Alamat ini cocok dengan identitas token yang terverifikasi.', lookalike: 'Risiko token tiruan', lookalikeText: 'Alamat ini mungkin meniru token yang dikenal. Jangan kirim sebelum mengonfirmasi mint address.', unknown: 'Tidak dapat diverifikasi', unknownText: 'Kami tidak dapat mengonfirmasi alamat ini. Tidak ada transaksi yang dibuat.', footer: 'Dibuat untuk transfer yang lebih teliti', privacy: 'Alamat Anda hanya digunakan untuk pemeriksaan ini.'
  }
} as const;

type Locale = keyof typeof copy;
interface WalletEventsFeature { on(event: 'change', listener: (props: { accounts?: readonly WalletAccountLike[] }) => void): () => void; }

function shortenAddress(value: string) { return value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value; }

export default function Home() {
  const [locale, setLocale] = useState<Locale>('en');
  const [mode, setMode] = useState<'send' | 'receive'>('send');
  const [address, setAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('IDR');
  const [status, setStatus] = useState<VerificationStatus>('NotConfigured');
  const [message, setMessage] = useState<string>(copy.en.readyText);
  const [isChecking, setIsChecking] = useState(false);
  const [wallet, setWallet] = useState<WalletSelection | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const t = copy[locale];

  useEffect(() => { document.documentElement.lang = locale === 'id' ? 'id' : 'en'; }, [locale]);

  useEffect(() => {
    if (!wallet) return;
    const events = wallet.wallet.features['standard:events'] as WalletEventsFeature | undefined;
    if (!events?.on) return;
    return events.on('change', ({ accounts }) => {
      if (accounts === undefined) return;
      const account = accounts.find((candidate) => (candidate.chains ?? []).some((chain) => chain === 'solana' || chain.startsWith('solana:')));
      setWallet(account ? { wallet: wallet.wallet, account } : null);
    });
  }, [wallet]);

  const statusCopy = useMemo(() => ({
    NotConfigured: { label: t.ready, text: status === 'NotConfigured' && message !== copy.en.readyText && message !== copy.id.readyText ? message : t.readyText, icon: '○' },
    Genuine: { label: t.genuine, text: t.genuineText, icon: '✓' },
    LookalikeRisk: { label: t.lookalike, text: t.lookalikeText, icon: '!' },
    Unknown: { label: t.unknown, text: t.unknownText, icon: '?' }
  }[status]), [message, status, t]);

  function toggleLocale() { const next = locale === 'en' ? 'id' : 'en'; setLocale(next); if (status === 'NotConfigured') setMessage(copy[next].readyText); }
  async function handleConnect() { setIsConnecting(true); setWalletError(null); try { const selection = await connectWallet(); if (!selection) { setWallet(null); setWalletError(t.walletUnavailable); return; } setWallet(selection); } catch { setWallet(null); setWalletError(t.walletError); } finally { setIsConnecting(false); } }
  async function handleVerify() { if (!address.trim()) return; setIsChecking(true); setStatus('NotConfigured'); const result = await handshakeService.verifyTokenAddress({ address: address.trim() }); setStatus(result.status); setMessage(result.message); setIsChecking(false); }
  function clearCheck() { setAddress(''); setStatus('NotConfigured'); setMessage(t.readyText); }

  return (
    <main className="shell">
      <nav className="topbar" aria-label="Primary navigation"><a className="logo" href="#top" aria-label="handshake home"><span className="logo-mark">↗</span>{t.brand}</a><div className="top-actions"><button className="language-button" onClick={toggleLocale} aria-label={`Switch language to ${t.language}`}><span>◎</span> {locale === 'en' ? 'EN' : 'ID'}</button><button className="connect-button" onClick={handleConnect} disabled={isConnecting}>{isConnecting ? t.walletConnecting : wallet ? shortenAddress(walletAddress(wallet) ?? wallet.account.address) : t.wallet}<span>↗</span></button></div></nav>
      <section className="hero" id="top"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot" />{t.eyebrow}</p><h1>{t.title}</h1><p className="subtitle">{t.subtitle}</p></div><div className="hero-orbit" aria-hidden="true"><div className="orbit-line orbit-line-one" /><div className="orbit-line orbit-line-two" /><div className="orbit-core">⌁</div><span className="orbit-pill pill-one">SAFE</span><span className="orbit-pill pill-two">CHECK</span></div></section>
      <section className="workspace" aria-label="Transfer workspace"><div className="mode-switch" role="tablist" aria-label="Transfer mode"><button className={mode === 'send' ? 'active' : ''} onClick={() => setMode('send')} role="tab" aria-selected={mode === 'send'}>{t.send}</button><button className={mode === 'receive' ? 'active' : ''} onClick={() => setMode('receive')} role="tab" aria-selected={mode === 'receive'}>{t.receive}</button></div><div className="workspace-grid">{walletError && <p role="alert" className="wallet-error">{walletError}</p>}<div className="form-card"><div className="card-heading"><div><p className="card-kicker">{mode === 'send' ? '01 / TRANSFER' : '01 / REQUEST'}</p><h2>{mode === 'send' ? t.send : t.receive} assets</h2></div><span className="soft-status"><span className="status-dot" />{wallet ? t.walletConnected : t.connected}</span></div><label htmlFor="address">{t.addressLabel}<span className="required">*</span></label><div className="address-field"><input id="address" value={address} onChange={(e) => { setAddress(e.target.value); if (status !== 'NotConfigured') setStatus('NotConfigured'); }} placeholder={t.addressPlaceholder} autoComplete="off" /><span className="field-icon">⌁</span></div><p className="field-help">{t.note}</p><div className="amount-row"><div><label htmlFor="amount">{t.amount}</label><div className="amount-field"><input id="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t.amountPlaceholder} /><span>USDC</span></div></div><div><label htmlFor="currency">{t.currency}</label><select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}><option>IDR</option><option>USD</option><option>SGD</option></select></div></div><div className="balance-line"><span>{t.balance}</span><strong>— {currency}</strong></div><button className="primary-button" onClick={handleVerify} disabled={!address.trim() || isChecking}>{isChecking ? t.checking : t.verify}<span>→</span></button><p className="privacy"><span>✦</span>{t.privacy}</p></div><div className={`result-card result-${status.toLowerCase()}`} aria-live="polite"><div className="result-top"><span className="result-step">02 / SIGNAL</span><span className="result-lock">◌</span></div><div className={`result-icon icon-${status.toLowerCase()}`}>{isChecking ? <span className="spinner" /> : statusCopy.icon}</div><h2>{isChecking ? t.checking : statusCopy.label}</h2><p>{isChecking ? (locale === 'id' ? 'Memeriksa format alamat dan identitas token…' : 'Verifying address format and token identity…') : statusCopy.text}</p>{status === 'LookalikeRisk' && <div className="warning-note"><strong>{locale === 'id' ? 'Berhenti sejenak.' : 'Pause here.'}</strong> {locale === 'id' ? 'Logo yang sama bukan bukti mint yang sama.' : 'A genuine logo is not proof of a genuine mint.'}</div>}{status === 'NotConfigured' && <div className="result-meta"><span>{t.noResult}</span><strong>{message !== copy.en.readyText && message !== copy.id.readyText ? t.notConfigured : '—'}</strong></div>}{status !== 'NotConfigured' && <button className="reset-button" onClick={clearCheck}>{t.reset} <span>↗</span></button>}</div></div></section>
      <footer><span>{t.footer}</span><span className="footer-rule" /><span>HANDSHAKE / 2026</span></footer>
    </main>
  );
}
