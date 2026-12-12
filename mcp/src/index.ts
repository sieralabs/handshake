#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { HandshakeClient } from "@sieralabshandshake/sdk";

const client = new HandshakeClient({
  baseUrl: process.env.HANDSHAKE_BASE_URL,
  apiKey: process.env.HANDSHAKE_API_KEY,
});

const server = new McpServer({
  name: "handshake",
  version: "0.1.0",
});

function jsonResult(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(value, null, 2),
      },
    ],
  };
}

server.registerTool(
  "handshake_health",
  {
    title: "Handshake health",
    description: "Get Handshake service liveness, version, and timestamp.",
    inputSchema: {},
  },
  async () => jsonResult(await client.health()),
);

server.registerTool(
  "handshake_signal",
  {
    title: "Verify Solana token mint",
    description: "Get the Handshake pre-sign risk signal for a canonical Solana token mint, including status, score, checks, provider evidence, freshness, and errors.",
    inputSchema: {
      mint: z.string().min(32).max(44).describe("Canonical Solana token mint address"),
    },
  },
  async ({ mint }) => jsonResult(await client.signal(mint)),
);

await server.connect(new StdioServerTransport());
