import type { Metadata } from 'next';
import { Navbar } from '../../components/navbar/Navbar';
import { SiteFooter } from '../../components/faq-footer/TeamsAndFaqFooter';
import { SdkMcpTutorial } from '../../components/sdk-mcp/SdkMcpTutorial';

export const metadata: Metadata = {
  title: 'SDK + MCP Tutorial — handshake',
  description:
    'Install the Handshake TypeScript SDK, run a live token verification quickstart, and connect the stdio MCP server to an MCP client.'
};

export default function SdkMcpPage() {
  return (
    <main className="shell" id="top">
      <Navbar />
      <SdkMcpTutorial />
      <SiteFooter />
    </main>
  );
}
