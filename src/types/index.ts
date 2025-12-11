/**
 * @file index.ts
 * @description Core type definitions for contract validation
 */

import { HttpMethod, SchemaType, MismatchType, Severity } from './constants.js';

/**
 * Source code location information
 */
export interface SourceLocation {
  file: string;
  line: number;
  column?: number;
}

/**
 * Field definition for request/response
 */
export interface FieldDefinition {
  name: string;
  type: SchemaType | string;
  required: boolean;
  description?: string;
}

/**
 * Parameter definition with type and constraints
 */
export interface ParamDefinition {
  name: string;
  type: SchemaType;
  required: boolean;
  location: 'query' | 'body' | 'path' | 'header';
  description?: string;
  schema?: Schema;
}

/**
 * Schema definition for request/response bodies
 */
export interface Schema {
  type: SchemaType;
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  additionalProperties?: boolean;
}

/**
 * API endpoint definition
 */
export interface Endpoint {
  method: HttpMethod;
  path: string;
  params: ParamDefinition[];
  request?: FieldDefinition[];
  response?: FieldDefinition[];
  responseSchema?: Schema;
  sourceLocation: SourceLocation;
  source?: SourceLocation;
  description?: string;
  requiresAuth?: boolean;
}

/**
 * Matched endpoint pair
 */
export interface MatchedEndpoint {
  backend: Endpoint;
  frontend: Endpoint;
  isValid: boolean;
}

/**
 * Contract mismatch between backend and frontend
 */
export interface Mismatch {
  type: MismatchType;
  severity: Severity | 'error' | 'warning' | 'info';
  method?: HttpMethod;
  path?: string;
  message: string;
  suggestion?: string;
  backendEndpoint?: Endpoint;
  frontendEndpoint?: Endpoint;
  backendLocation?: SourceLocation;
  frontendLocation?: SourceLocation;
  details?: Record<string, unknown>;
  expected?: unknown;
  actual?: unknown;
}

/**
 * Scan result from parsing a project
 */
export interface ScanResult {
  framework: string;
  endpoints: Endpoint[];
  timestamp: string;
  projectPath: string;
}

/**
 * Coverage statistics
 */
export interface CoverageStats {
  backendCovered: number;
  frontendValid: number;
}

/**
 * Comparison result between backend and frontend contracts
 */
export interface ComparisonResult {
  id?: string;
  matches: MatchedEndpoint[];
  mismatches: Mismatch[];
  coverage: CoverageStats;
  backend?: ScanResult;
  frontend?: ScanResult;
  timestamp?: string;
  summary?: {
    totalEndpoints: number;
    matchingEndpoints: number;
    mismatchedEndpoints: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
  };
}

/**
 * Framework detection result
 */
export interface DetectedFrameworks {
  backend: string | null;
  frontend: string | null;
  confidence?: number;
}

/**
 * Cache entry for parsed results
 */
export interface CacheEntry {
  hash: string;
  result: ScanResult;
  timestamp: number;
}

/**
 * Re-export constants for convenience
 */
export { HttpMethod, SchemaType, MismatchType, Severity } from './constants.js';
