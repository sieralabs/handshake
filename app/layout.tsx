import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'handshake — safer token transfers',
  description: 'Check a token address before you send or receive.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body>{children}</body></html>;
}
