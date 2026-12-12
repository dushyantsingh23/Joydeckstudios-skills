#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createJoydeckGameMcpServer } from './server.js';

async function main() {
  const server = createJoydeckGameMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[joydeck-game-mcp] Fatal startup error:', err);
  process.exit(1);
});
