/**
 * @file subprocess-sanitizer.ts
 * @description Safely executes Python parser subprocess with timeout and argument sanitization
 */

import { spawn } from 'child_process';
import { SecurityError, ParseError } from '../errors/index.js';

/**
 * Allowed framework names for validation
 */
const ALLOWED_FRAMEWORKS = [
  'express',
  'fastapi',
  'django',
  'nestjs',
  'flask',
  'react',
] as const;

/**
 * Subprocess timeout in milliseconds (30 seconds)
 */
const SUBPROCESS_TIMEOUT_MS = 30000;

/**
 * Executes Python parser with security constraints
 *
 * @param {string} scriptPath - Absolute path to Python script
 * @param {string} framework - Framework name to parse
 * @param {string} projectPath - Project directory path
 * @returns {Promise<string>} JSON output from parser
 * @throws {SecurityError} If framework is not whitelisted
 * @throws {ParseError} If subprocess fails or times out
 *
 * @example
 * const output = await executePythonParser(
 *   '/app/parsers/express.py',
 *   'express',
 *   '/home/user/project'
 * );
 */
export async function executePythonParser(
  scriptPath: string,
  framework: string,
  projectPath: string
): Promise<string> {
  // Validate framework against whitelist
  if (!ALLOWED_FRAMEWORKS.includes(framework as any)) {
    throw new SecurityError(
      'Framework not allowed',
      { framework, allowedFrameworks: ALLOWED_FRAMEWORKS }
    );
  }

  // Build argument array (no shell interpolation)
  const args = [scriptPath, projectPath];

  return new Promise((resolve, reject) => {
    // Spawn with shell: false for security
    const child = spawn('python3', args, {
      shell: false,
      timeout: SUBPROCESS_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    // Handle timeout
    const timeoutId = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new ParseError(
        'Parser subprocess timed out',
        { framework, timeout: SUBPROCESS_TIMEOUT_MS, stderr }
      ));
    }, SUBPROCESS_TIMEOUT_MS);

    child.on('error', (error) => {
      clearTimeout(timeoutId);
      reject(new ParseError(
        'Failed to spawn parser subprocess',
        { framework, originalError: error }
      ));
    });

    child.on('close', (code) => {
      clearTimeout(timeoutId);

      if (code !== 0) {
        reject(new ParseError(
          `Parser exited with code ${code}`,
          { framework, exitCode: code, stderr }
        ));
        return;
      }

      resolve(stdout);
    });
  });
}
