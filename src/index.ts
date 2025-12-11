#!/usr/bin/env bun
/**
 * @file index.ts
 * @description Entry point for Contract Validator MCP server
 */

import { startServer } from './server.js';
import { logError } from './errors/error-handler.js';

/**
 * Main entry point
 */
async function main(): Promise<void> {
  try {
    await startServer();
  } catch (error) {
    logError(error, 'main');
    process.exit(1);
  }
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logError(error, 'uncaughtException');
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logError(reason, 'unhandledRejection');
  process.exit(1);
});

// Start server
main();
