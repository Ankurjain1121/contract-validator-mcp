/**
 * @file compare-contracts.ts
 * @description Compares backend and frontend API contracts to find mismatches
 */

import { randomUUID } from 'crypto';
import { validateProjectPath } from '../security/path-validator.js';
import { detectFramework } from '../detector/framework.js';
import {
  compareContractsSchema,
  CompareContractsInput,
} from '../security/input-schemas.js';
import { ComparisonResult } from '../types/index.js';
import { ValidationError } from '../errors/index.js';

/**
 * Compares backend and frontend contracts
 *
 * @param {unknown} args - Tool arguments
 * @returns {Promise<object>} MCP tool response with comparison results
 * @throws {ValidationError} If input validation fails
 * @throws {SecurityError} If path validation fails
 *
 * @example
 * const result = await compareContracts({
 *   backendPath: '/path/to/backend',
 *   frontendPath: '/path/to/frontend',
 *   strict: true
 * });
 */
export async function compareContracts(args: unknown): Promise<object> {
  // Validate input
  const input: CompareContractsInput = compareContractsSchema.parse(args);

  // Validate paths
  const backendPath = await validateProjectPath(input.backendPath);
  const frontendPath = await validateProjectPath(input.frontendPath);

  // Detect frameworks if not provided
  let backendFramework = input.backendFramework;
  let frontendFramework = input.frontendFramework;

  if (!backendFramework) {
    const detected = await detectFramework(backendPath);
    backendFramework = detected.backend as any;

    if (!backendFramework) {
      throw new ValidationError('Could not detect backend framework', {
        backendPath,
      });
    }
  }

  if (!frontendFramework) {
    const detected = await detectFramework(frontendPath);
    frontendFramework = detected.frontend as any;

    if (!frontendFramework) {
      throw new ValidationError('Could not detect frontend framework', {
        frontendPath,
      });
    }
  }

  // TODO: Implement actual comparison logic in future phases
  // For now, return stub result
  const result: ComparisonResult = {
    id: randomUUID(),
    backend: {
      framework: backendFramework,
      endpoints: [],
      timestamp: new Date().toISOString(),
      projectPath: backendPath,
    },
    frontend: {
      framework: frontendFramework,
      endpoints: [],
      timestamp: new Date().toISOString(),
      projectPath: frontendPath,
    },
    matches: [],
    mismatches: [],
    coverage: {
      backendCovered: 0,
      frontendValid: 0,
    },
    timestamp: new Date().toISOString(),
    summary: {
      totalEndpoints: 0,
      matchingEndpoints: 0,
      mismatchedEndpoints: 0,
      errorCount: 0,
      warningCount: 0,
      infoCount: 0,
    },
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
}
