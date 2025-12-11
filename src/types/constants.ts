/**
 * @file constants.ts
 * @description Application constants, enums, and configuration values
 */

/**
 * Supported HTTP methods
 */
export enum HttpMethod {
  GET = 'GET',
  POST = 'POST',
  PUT = 'PUT',
  PATCH = 'PATCH',
  DELETE = 'DELETE',
}

/**
 * Schema type identifiers
 */
export enum SchemaType {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  OBJECT = 'object',
  ARRAY = 'array',
  ANY = 'any',
  UNKNOWN = 'unknown',
}

/**
 * Types of contract mismatches
 */
export enum MismatchType {
  MISSING_ENDPOINT = 'missing_endpoint',
  ORPHAN_ENDPOINT = 'orphan_endpoint',
  EXTRA_ENDPOINT = 'extra_endpoint',
  METHOD_MISMATCH = 'method_mismatch',
  PARAM_TYPE_MISMATCH = 'param_type_mismatch',
  MISSING_PARAM = 'missing_param',
  EXTRA_PARAM = 'extra_param',
  RESPONSE_SCHEMA_MISMATCH = 'response_schema_mismatch',
  FIELD_NAME_MISMATCH = 'field_name_mismatch',
  MISSING_REQUIRED_FIELD = 'missing_required_field',
  EXTRA_FIELD = 'extra_field',
  TYPE_MISMATCH = 'type_mismatch',
}

/**
 * Severity levels for mismatches
 */
export enum Severity {
  ERROR = 'error',
  WARNING = 'warning',
  INFO = 'info',
}

/**
 * Error codes for structured error handling
 */
export enum ErrorCode {
  SECURITY_VIOLATION = 'SECURITY_VIOLATION',
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  PARSE_ERROR = 'PARSE_ERROR',
  FRAMEWORK_NOT_DETECTED = 'FRAMEWORK_NOT_DETECTED',
  SUBPROCESS_TIMEOUT = 'SUBPROCESS_TIMEOUT',
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  INVALID_INPUT = 'INVALID_INPUT',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

/**
 * Supported backend frameworks
 */
export const BACKEND_FRAMEWORKS = [
  'express',
  'fastapi',
  'django',
  'nestjs',
  'flask',
] as const;

/**
 * Supported frontend frameworks
 */
export const FRONTEND_FRAMEWORKS = [
  'react',
] as const;

/**
 * All supported frameworks
 */
export const ALL_FRAMEWORKS = [
  ...BACKEND_FRAMEWORKS,
  ...FRONTEND_FRAMEWORKS,
] as const;

/**
 * Maximum cache entries (LRU eviction)
 */
export const MAX_CACHE_ENTRIES = 100;

/**
 * Subprocess timeout in milliseconds
 */
export const SUBPROCESS_TIMEOUT_MS = 30000;

/**
 * Rate limit per minute
 */
export const RATE_LIMIT_PER_MINUTE = 60;

/**
 * Type exports
 */
export type BackendFramework = typeof BACKEND_FRAMEWORKS[number];
export type FrontendFramework = typeof FRONTEND_FRAMEWORKS[number];
export type Framework = typeof ALL_FRAMEWORKS[number];
