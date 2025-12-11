/**
 * @file contract.ts
 * @description Compares backend and frontend API contracts to detect mismatches and inconsistencies
 */

import { distance } from 'fastest-levenshtein';
import type {
  Endpoint,
  ComparisonResult,
  MatchedEndpoint,
  Mismatch,
  FieldDefinition,
} from '../types/index.js';
import { MismatchType, Severity } from '../types/constants.js';

/**
 * Similarity threshold for fuzzy field name matching (30%)
 */
const FUZZY_MATCH_THRESHOLD = 0.3;

/**
 * Compares backend and frontend API contracts
 * @param backend - Array of backend endpoints
 * @param frontend - Array of frontend endpoints
 * @returns Comparison result with matches, mismatches, and coverage statistics
 */
export function compareContracts(
  backend: Endpoint[],
  frontend: Endpoint[]
): ComparisonResult {
  const matches: MatchedEndpoint[] = [];
  const mismatches: Mismatch[] = [];
  const matchedBackendPaths = new Set<string>();
  const matchedFrontendPaths = new Set<string>();

  // First pass: Find matches and method mismatches
  for (const fe of frontend) {
    const backendMatches = backend.filter((be) => be.path === fe.path);

    if (backendMatches.length === 0) {
      // Frontend calls endpoint that doesn't exist in backend
      mismatches.push({
        type: MismatchType.MISSING_ENDPOINT,
        severity: Severity.ERROR,
        frontendEndpoint: fe,
        message: `Frontend calls ${fe.method} ${fe.path} but backend doesn't define this endpoint`,
        suggestion: `Add ${fe.method} ${fe.path} endpoint to backend or remove frontend call`,
      });
      continue;
    }

    const exactMatch = backendMatches.find((be) => be.method === fe.method);

    if (!exactMatch) {
      // Same path but different HTTP method
      const methods = backendMatches.map((be) => be.method).join(', ');
      mismatches.push({
        type: MismatchType.METHOD_MISMATCH,
        severity: Severity.ERROR,
        frontendEndpoint: fe,
        backendEndpoint: backendMatches[0],
        message: `Method mismatch for ${fe.path}: frontend uses ${fe.method} but backend defines ${methods}`,
        suggestion: `Change frontend to use ${methods} or update backend to support ${fe.method}`,
      });
      continue;
    }

    // Found exact match - compare fields
    const fieldMismatches = compareFields(exactMatch, fe);
    mismatches.push(...fieldMismatches);

    matches.push({
      backend: exactMatch,
      frontend: fe,
      isValid: fieldMismatches.length === 0,
    });

    matchedBackendPaths.add(`${exactMatch.method}:${exactMatch.path}`);
    matchedFrontendPaths.add(`${fe.method}:${fe.path}`);
  }

  // Second pass: Find orphan backend endpoints
  for (const be of backend) {
    const key = `${be.method}:${be.path}`;
    if (!matchedBackendPaths.has(key)) {
      mismatches.push({
        type: MismatchType.ORPHAN_ENDPOINT,
        severity: Severity.INFO,
        backendEndpoint: be,
        message: `Backend endpoint ${be.method} ${be.path} is not called by frontend`,
        suggestion: `Remove unused endpoint or add frontend implementation`,
      });
    }
  }

  const coverage = {
    backendCovered: matchedBackendPaths.size / Math.max(backend.length, 1),
    frontendValid:
      matches.filter((m) => m.isValid).length / Math.max(frontend.length, 1),
  };

  return {
    matches,
    mismatches,
    coverage,
  };
}

/**
 * Compares request/response fields between backend and frontend endpoints
 * @param backend - Backend endpoint definition
 * @param frontend - Frontend endpoint definition
 * @returns Array of field-level mismatches
 */
function compareFields(backend: Endpoint, frontend: Endpoint): Mismatch[] {
  const mismatches: Mismatch[] = [];

  // Compare request fields
  if (backend.request && frontend.request) {
    mismatches.push(
      ...compareFieldDefinitions(
        backend.request,
        frontend.request,
        backend,
        frontend,
        'request'
      )
    );
  }

  // Compare response fields
  if (backend.response && frontend.response) {
    mismatches.push(
      ...compareFieldDefinitions(
        backend.response,
        frontend.response,
        backend,
        frontend,
        'response'
      )
    );
  }

  return mismatches;
}

/**
 * Compares field definitions between backend and frontend
 * @param backendFields - Backend field definitions
 * @param frontendFields - Frontend field definitions
 * @param backendEndpoint - Backend endpoint context
 * @param frontendEndpoint - Frontend endpoint context
 * @param fieldType - Type of fields being compared (request/response)
 * @returns Array of field-level mismatches
 */
function compareFieldDefinitions(
  backendFields: FieldDefinition[],
  frontendFields: FieldDefinition[],
  backendEndpoint: Endpoint,
  frontendEndpoint: Endpoint,
  fieldType: 'request' | 'response'
): Mismatch[] {
  const mismatches: Mismatch[] = [];
  const backendFieldMap = new Map(backendFields.map((f) => [f.name, f]));
  const frontendFieldMap = new Map(frontendFields.map((f) => [f.name, f]));

  // Check for missing required fields in frontend
  for (const bf of backendFields) {
    if (bf.required && !frontendFieldMap.has(bf.name)) {
      // Check for similar field names (typos)
      const similarField = findSimilarFieldName(
        bf.name,
        Array.from(frontendFieldMap.keys())
      );

      if (similarField) {
        mismatches.push({
          type: MismatchType.FIELD_NAME_MISMATCH,
          severity: Severity.ERROR,
          backendEndpoint,
          frontendEndpoint,
          message: `Possible typo in ${fieldType}: frontend uses "${similarField}" but backend expects "${bf.name}"`,
          suggestion: `Rename frontend field from "${similarField}" to "${bf.name}"`,
          details: { fieldName: bf.name, actualName: similarField },
        });
      } else {
        mismatches.push({
          type: MismatchType.MISSING_REQUIRED_FIELD,
          severity: Severity.ERROR,
          backendEndpoint,
          frontendEndpoint,
          message: `Missing required ${fieldType} field: "${bf.name}" (${bf.type})`,
          suggestion: `Add "${bf.name}" field to frontend ${fieldType}`,
          details: { fieldName: bf.name, fieldType: bf.type },
        });
      }
    }
  }

  // Check for extra fields in frontend and type mismatches
  for (const ff of frontendFields) {
    const bf = backendFieldMap.get(ff.name);

    if (!bf) {
      // Frontend sends field backend doesn't expect
      const similarField = findSimilarFieldName(
        ff.name,
        Array.from(backendFieldMap.keys())
      );

      if (similarField) {
        mismatches.push({
          type: MismatchType.FIELD_NAME_MISMATCH,
          severity: Severity.WARNING,
          backendEndpoint,
          frontendEndpoint,
          message: `Possible typo in ${fieldType}: frontend uses "${ff.name}" but backend expects "${similarField}"`,
          suggestion: `Rename frontend field from "${ff.name}" to "${similarField}"`,
          details: { fieldName: similarField, actualName: ff.name },
        });
      } else {
        mismatches.push({
          type: MismatchType.EXTRA_FIELD,
          severity: Severity.WARNING,
          backendEndpoint,
          frontendEndpoint,
          message: `Extra ${fieldType} field: frontend sends "${ff.name}" but backend doesn't expect it`,
          suggestion: `Remove "${ff.name}" from frontend ${fieldType} or add to backend schema`,
          details: { fieldName: ff.name },
        });
      }
    } else if (bf.type !== ff.type) {
      // Type mismatch
      mismatches.push({
        type: MismatchType.TYPE_MISMATCH,
        severity: Severity.ERROR,
        backendEndpoint,
        frontendEndpoint,
        message: `Type mismatch for ${fieldType} field "${ff.name}": frontend uses ${ff.type} but backend expects ${bf.type}`,
        suggestion: `Change frontend field type from ${ff.type} to ${bf.type}`,
        details: {
          fieldName: ff.name,
          expectedType: bf.type,
          actualType: ff.type,
        },
      });
    }
  }

  return mismatches;
}

/**
 * Finds a similar field name using fuzzy matching
 * @param target - Target field name to match
 * @param candidates - Array of candidate field names
 * @returns Similar field name if found, otherwise undefined
 */
function findSimilarFieldName(
  target: string,
  candidates: string[]
): string | undefined {
  const targetLower = target.toLowerCase();

  for (const candidate of candidates) {
    if (isSimilarFieldName(targetLower, candidate.toLowerCase())) {
      return candidate;
    }
  }

  return undefined;
}

/**
 * Checks if two field names are similar using Levenshtein distance
 * @param a - First field name (lowercase)
 * @param b - Second field name (lowercase)
 * @returns True if field names are similar (within threshold)
 */
function isSimilarFieldName(a: string, b: string): boolean {
  const dist = distance(a, b);
  const maxLen = Math.max(a.length, b.length);
  return dist / maxLen < FUZZY_MATCH_THRESHOLD;
}
