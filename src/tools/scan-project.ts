/**
 * @file scan-project.ts
 * @description Scans project to extract API endpoints and contracts
 */

import { validateProjectPath } from '../security/path-validator.js';
import { detectFramework } from '../detector/framework.js';
import { getCachedOrParse } from '../cache/file-cache.js';
import { scanProjectSchema, ScanProjectInput } from '../security/input-schemas.js';
import { ScanResult, Endpoint } from '../types/index.js';
import { ValidationError } from '../errors/index.js';

/**
 * Scans a project directory to extract API endpoints
 *
 * @param {unknown} args - Tool arguments
 * @returns {Promise<object>} MCP tool response with scan results
 * @throws {ValidationError} If input validation fails
 * @throws {SecurityError} If path validation fails
 *
 * @example
 * const result = await scanProject({
 *   projectPath: '/path/to/project',
 *   framework: 'express',
 *   includeTypes: true
 * });
 */
export async function scanProject(args: unknown): Promise<object> {
  // Validate input
  const input: ScanProjectInput = scanProjectSchema.parse(args);

  // Validate and resolve project path
  const validatedPath = await validateProjectPath(input.projectPath);

  // Detect framework if not provided
  let framework = input.framework;
  if (!framework) {
    const detected = await detectFramework(validatedPath);
    framework = (detected.backend || detected.frontend) as any;

    if (!framework) {
      throw new ValidationError('Could not detect framework', {
        projectPath: validatedPath,
      });
    }
  }

  // Get cached or parse
  const result = await getCachedOrParse(validatedPath, async () => {
    // TODO: Implement actual parsing logic in future phases
    // For now, return stub result
    const scanResult: ScanResult = {
      framework,
      endpoints: [],
      timestamp: new Date().toISOString(),
      projectPath: validatedPath,
    };

    return scanResult;
  });

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
}
