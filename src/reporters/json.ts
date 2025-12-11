/**
 * @file json.ts
 * @description Generates structured JSON reports for machine parsing and CI/CD integration
 */

import type { ComparisonResult } from '../types/index.js';

/**
 * Generates a structured JSON report from comparison results
 * @param result - Contract comparison result
 * @returns JSON string with full comparison details
 */
export function generateJsonReport(result: ComparisonResult): string {
  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      totalMatches: result.matches.length,
      validMatches: result.matches.filter((m) => m.isValid).length,
      totalMismatches: result.mismatches.length,
      coverage: {
        backendCovered: roundToTwoDecimals(result.coverage.backendCovered * 100),
        frontendValid: roundToTwoDecimals(result.coverage.frontendValid * 100),
      },
    },
    mismatches: result.mismatches.map((mismatch) => ({
      type: mismatch.type,
      severity: mismatch.severity,
      message: mismatch.message,
      suggestion: mismatch.suggestion,
      frontend: mismatch.frontendEndpoint
        ? {
            method: mismatch.frontendEndpoint.method,
            path: mismatch.frontendEndpoint.path,
            source: mismatch.frontendEndpoint.source,
          }
        : undefined,
      backend: mismatch.backendEndpoint
        ? {
            method: mismatch.backendEndpoint.method,
            path: mismatch.backendEndpoint.path,
            source: mismatch.backendEndpoint.source,
          }
        : undefined,
      details: mismatch.details,
    })),
    matches: result.matches.map((match) => ({
      isValid: match.isValid,
      backend: {
        method: match.backend.method,
        path: match.backend.path,
        source: match.backend.source,
      },
      frontend: {
        method: match.frontend.method,
        path: match.frontend.path,
        source: match.frontend.source,
      },
    })),
  };

  return JSON.stringify(report, null, 2);
}

/**
 * Rounds a number to two decimal places
 * @param num - Number to round
 * @returns Rounded number
 */
function roundToTwoDecimals(num: number): number {
  return Math.round(num * 100) / 100;
}
