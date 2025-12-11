/**
 * @file error-handler.ts
 * @description Centralized error handling for MCP tool responses
 */

import { McpError, ErrorCode as McpErrorCode } from '@modelcontextprotocol/sdk/types.js';
import { ContractValidatorError, SecurityError, ValidationError, ParseError } from './index.js';

/**
 * Converts application errors to MCP-compatible error responses
 *
 * @param {unknown} error - Error to handle
 * @param {string} toolName - Name of the tool that threw the error
 * @returns {McpError} MCP error object
 *
 * @example
 * try {
 *   // ... tool logic
 * } catch (error) {
 *   throw handleToolError(error, 'scan-project');
 * }
 */
export function handleToolError(error: unknown, toolName: string): McpError {
  // Handle known application errors
  if (error instanceof SecurityError) {
    return new McpError(
      McpErrorCode.InvalidRequest,
      `[${toolName}] Security violation: ${error.message}`,
      error.context
    );
  }

  if (error instanceof ValidationError) {
    return new McpError(
      McpErrorCode.InvalidParams,
      `[${toolName}] Validation failed: ${error.message}`,
      error.context
    );
  }

  if (error instanceof ParseError) {
    return new McpError(
      McpErrorCode.InternalError,
      `[${toolName}] Parse error: ${error.message}`,
      error.context
    );
  }

  if (error instanceof ContractValidatorError) {
    return new McpError(
      McpErrorCode.InternalError,
      `[${toolName}] ${error.message}`,
      error.context
    );
  }

  // Handle standard errors
  if (error instanceof Error) {
    return new McpError(
      McpErrorCode.InternalError,
      `[${toolName}] Unexpected error: ${error.message}`,
      { stack: error.stack }
    );
  }

  // Handle unknown errors
  return new McpError(
    McpErrorCode.InternalError,
    `[${toolName}] Unknown error occurred`,
    { error: String(error) }
  );
}

/**
 * Logs error with context for debugging
 *
 * @param {unknown} error - Error to log
 * @param {string} context - Additional context
 */
export function logError(error: unknown, context: string): void {
  if (error instanceof ContractValidatorError) {
    console.error(`[${context}] ${error.name}: ${error.message}`, error.context);
  } else if (error instanceof Error) {
    console.error(`[${context}] ${error.name}: ${error.message}`);
    console.error(error.stack);
  } else {
    console.error(`[${context}] Unknown error:`, error);
  }
}
