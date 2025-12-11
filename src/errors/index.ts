/**
 * @file index.ts
 * @description Custom error classes for structured error handling
 */

import { ErrorCode } from '../types/constants.js';

/**
 * Base error class for contract validator
 */
export class ContractValidatorError extends Error {
  /** Error code for programmatic handling */
  public readonly code: ErrorCode;
  /** Additional context data */
  public readonly context?: Record<string, unknown>;
  /** Original error if wrapped */
  public readonly cause?: Error;

  /**
   * Creates a contract validator error
   *
   * @param {string} message - Error message
   * @param {ErrorCode} code - Error code
   * @param {Record<string, unknown>} context - Additional context
   * @param {Error} cause - Original error
   */
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.UNKNOWN_ERROR,
    context?: Record<string, unknown>,
    cause?: Error
  ) {
    super(message);
    this.name = 'ContractValidatorError';
    this.code = code;
    this.context = context;
    this.cause = cause;

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Converts error to JSON format
   *
   * @returns {object} JSON representation
   */
  toJSON(): object {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
      stack: this.stack,
      cause: this.cause?.message,
    };
  }
}

/**
 * Security-related errors (path traversal, unauthorized access)
 */
export class SecurityError extends ContractValidatorError {
  /**
   * Creates a security error
   *
   * @param {string} message - Error message
   * @param {Record<string, unknown>} context - Additional context
   */
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.SECURITY_VIOLATION, context);
    this.name = 'SecurityError';
  }
}

/**
 * Parse errors (framework parsing, syntax errors)
 */
export class ParseError extends ContractValidatorError {
  /**
   * Creates a parse error
   *
   * @param {string} message - Error message
   * @param {Record<string, unknown>} context - Additional context
   */
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.PARSE_ERROR, context);
    this.name = 'ParseError';
  }
}

/**
 * Validation errors (input validation, schema validation)
 */
export class ValidationError extends ContractValidatorError {
  /**
   * Creates a validation error
   *
   * @param {string} message - Error message
   * @param {Record<string, unknown>} context - Additional context
   */
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.VALIDATION_FAILED, context);
    this.name = 'ValidationError';
  }
}

/**
 * Framework detection errors
 */
export class FrameworkDetectionError extends ContractValidatorError {
  /**
   * Creates a framework detection error
   *
   * @param {string} message - Error message
   * @param {Record<string, unknown>} context - Additional context
   */
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.FRAMEWORK_NOT_DETECTED, context);
    this.name = 'FrameworkDetectionError';
  }
}
