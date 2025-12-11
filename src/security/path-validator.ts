/**
 * @file path-validator.ts
 * @description Validates and sanitizes project paths to prevent path traversal attacks
 */

import { promises as fs } from 'fs';
import { resolve, isAbsolute, sep } from 'path';
import { SecurityError, ValidationError } from '../errors/index.js';

/**
 * Allowed base directories for project scanning
 */
const ALLOWED_BASE_DIRS = [
  process.cwd(),
  process.env.HOME || process.env.USERPROFILE || '',
  '/tmp',
  '/var/tmp',
];

/**
 * Validates a project path for security and existence
 *
 * @param {string} projectPath - Path to validate
 * @returns {Promise<string>} Resolved absolute path
 * @throws {SecurityError} If path is outside allowed directories or contains traversal
 * @throws {ValidationError} If path doesn't exist or isn't a directory
 *
 * @example
 * const validPath = await validateProjectPath('./my-project');
 * // Returns: '/home/user/my-project'
 */
export async function validateProjectPath(projectPath: string): Promise<string> {
  // Convert to absolute path
  const absolutePath = isAbsolute(projectPath)
    ? projectPath
    : resolve(process.cwd(), projectPath);

  // Resolve symlinks and normalize path
  let realPath: string;
  try {
    realPath = await fs.realpath(absolutePath);
  } catch (error) {
    throw new ValidationError(
      `Path does not exist: ${projectPath}`,
      { path: projectPath, originalError: error }
    );
  }

  // Check for path traversal attempts
  if (realPath.includes('..') || realPath.includes(`.${sep}.`)) {
    throw new SecurityError(
      'Path traversal detected',
      { path: projectPath, resolvedPath: realPath }
    );
  }

  // Verify path is within allowed base directories
  const isAllowed = ALLOWED_BASE_DIRS.some(baseDir => {
    if (!baseDir) return false;
    const normalizedBase = resolve(baseDir);
    return realPath.startsWith(normalizedBase);
  });

  if (!isAllowed) {
    throw new SecurityError(
      'Path is outside allowed directories',
      {
        path: projectPath,
        resolvedPath: realPath,
        allowedDirs: ALLOWED_BASE_DIRS.filter(Boolean)
      }
    );
  }

  // Verify path exists and is a directory
  let stats;
  try {
    stats = await fs.stat(realPath);
  } catch (error) {
    throw new ValidationError(
      `Cannot access path: ${projectPath}`,
      { path: projectPath, originalError: error }
    );
  }

  if (!stats.isDirectory()) {
    throw new ValidationError(
      'Path must be a directory',
      { path: projectPath, resolvedPath: realPath }
    );
  }

  return realPath;
}
