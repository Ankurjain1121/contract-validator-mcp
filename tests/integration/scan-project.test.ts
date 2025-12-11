/**
 * @file scan-project.test.ts
 * @description Integration tests for scan_project tool
 */

import { describe, test, expect } from 'bun:test';
import { scanProject } from '../../src/tools/scan-project.js';
import path from 'path';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';

describe('scanProject integration', () => {
  test('should scan Express project and return result', async () => {
    // Create temp directory with Express project
    const tempDir = path.join(tmpdir(), `test-scan-express-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      // Create package.json with express
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-express-app',
          dependencies: {
            express: '^4.18.0'
          }
        })
      );

      const result = await scanProject({ projectPath: tempDir });

      expect(result).toHaveProperty('content');
      expect(Array.isArray((result as any).content)).toBe(true);

      const content = JSON.parse((result as any).content[0].text);
      expect(content.framework).toBe('express');
      expect(content.projectPath).toBe(tempDir);
      expect(content.timestamp).toBeDefined();
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should scan React project and return result', async () => {
    const tempDir = path.join(tmpdir(), `test-scan-react-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-react-app',
          dependencies: {
            react: '^18.0.0'
          }
        })
      );

      const result = await scanProject({ projectPath: tempDir });
      const content = JSON.parse((result as any).content[0].text);

      expect(content.framework).toBe('react');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should respect provided framework override', async () => {
    const tempDir = path.join(tmpdir(), `test-scan-override-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      // Create package.json with both express and react
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-fullstack-app',
          dependencies: {
            express: '^4.18.0',
            react: '^18.0.0'
          }
        })
      );

      // Explicitly request express
      const result = await scanProject({
        projectPath: tempDir,
        framework: 'express'
      });
      const content = JSON.parse((result as any).content[0].text);

      expect(content.framework).toBe('express');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should reject invalid project path', async () => {
    await expect(
      scanProject({ projectPath: '/this/path/does/not/exist' })
    ).rejects.toThrow();
  });

  test('should reject when no framework detected', async () => {
    const tempDir = path.join(tmpdir(), `test-scan-noframework-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      // Create empty package.json
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-empty-app',
          dependencies: {}
        })
      );

      await expect(scanProject({ projectPath: tempDir })).rejects.toThrow();
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should validate input schema', async () => {
    // Missing required projectPath
    await expect(scanProject({})).rejects.toThrow();

    // Invalid projectPath type
    await expect(scanProject({ projectPath: 123 })).rejects.toThrow();
  });
});
