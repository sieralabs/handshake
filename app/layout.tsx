import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'handshake — Token Trust Intelligence',
  description: 'Inspect a Solana mint before you send or receive. Token identity, market context, and on-chain evidence in one signal card.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body>{children}</body></html>;
}
