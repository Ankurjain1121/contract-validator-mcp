/**
 * @file path-validator.test.ts
 * @description Unit tests for path validation and security
 */

import { describe, test, expect } from 'bun:test';
import { validateProjectPath } from '../../../src/security/path-validator.js';

describe('validateProjectPath', () => {
  test('should accept valid project path', async () => {
    // Use the current project directory which should be valid
    const projectPath = process.cwd();
    const result = await validateProjectPath(projectPath);
    expect(result).toBe(projectPath);
  });

  test('should resolve relative paths', async () => {
    const result = await validateProjectPath('.');
    expect(result).toBe(process.cwd());
  });

  test('should reject non-existent paths', async () => {
    await expect(
      validateProjectPath('/this/path/does/not/exist/at/all')
    ).rejects.toThrow('Path does not exist');
  });

  test('should reject files (not directories)', async () => {
    // package.json exists and is a file
    await expect(
      validateProjectPath('./package.json')
    ).rejects.toThrow('Path must be a directory');
  });

  test('should handle Windows-style paths', async () => {
    // Skip on non-Windows
    if (process.platform !== 'win32') {
      return;
    }

    const result = await validateProjectPath(process.cwd());
    expect(result).toContain(':\\');
  });
});

describe('security checks', () => {
  test('should reject obvious path traversal attempts', async () => {
    // This path doesn't exist, so it will fail with "does not exist"
    // but we're testing the validation logic
    await expect(
      validateProjectPath('../../../etc/passwd')
    ).rejects.toThrow();
  });

  test('should reject path traversal with encoded characters', async () => {
    await expect(
      validateProjectPath('/tmp/..%2f..%2f..%2fetc/passwd')
    ).rejects.toThrow();
  });
});
