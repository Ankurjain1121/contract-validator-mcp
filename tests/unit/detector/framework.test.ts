/**
 * @file framework.test.ts
 * @description Unit tests for framework detection
 */

import { describe, test, expect } from 'bun:test';
import { detectFramework } from '../../../src/detector/framework.js';
import path from 'path';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';

describe('detectFramework', () => {
  test('should detect Express.js from package.json', async () => {
    // Create temp directory with Express package.json
    const tempDir = path.join(tmpdir(), `test-express-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-app',
          dependencies: {
            express: '^4.18.0'
          }
        })
      );

      const result = await detectFramework(tempDir);
      expect(result.backend).toBe('express');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should detect React from package.json', async () => {
    const tempDir = path.join(tmpdir(), `test-react-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-app',
          dependencies: {
            react: '^18.0.0'
          }
        })
      );

      const result = await detectFramework(tempDir);
      expect(result.frontend).toBe('react');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should detect both Express and React', async () => {
    const tempDir = path.join(tmpdir(), `test-fullstack-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-app',
          dependencies: {
            express: '^4.18.0',
            react: '^18.0.0'
          }
        })
      );

      const result = await detectFramework(tempDir);
      expect(result.backend).toBe('express');
      expect(result.frontend).toBe('react');
      expect(result.confidence).toBeGreaterThan(0);
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should detect FastAPI from requirements.txt', async () => {
    const tempDir = path.join(tmpdir(), `test-fastapi-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'requirements.txt'),
        'fastapi>=0.100.0\nuvicorn>=0.23.0\n'
      );

      const result = await detectFramework(tempDir);
      expect(result.backend).toBe('fastapi');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should detect Django from requirements.txt', async () => {
    const tempDir = path.join(tmpdir(), `test-django-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'requirements.txt'),
        'Django>=4.0\ndjango-rest-framework>=3.14.0\n'
      );

      const result = await detectFramework(tempDir);
      expect(result.backend).toBe('django');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should throw error when no framework detected', async () => {
    const tempDir = path.join(tmpdir(), `test-empty-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      // Create empty package.json with no relevant deps
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-app',
          dependencies: {}
        })
      );

      await expect(detectFramework(tempDir)).rejects.toThrow(
        'Could not detect any supported framework'
      );
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('should detect NestJS from package.json', async () => {
    const tempDir = path.join(tmpdir(), `test-nestjs-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });

    try {
      await fs.writeFile(
        path.join(tempDir, 'package.json'),
        JSON.stringify({
          name: 'test-app',
          dependencies: {
            '@nestjs/core': '^10.0.0'
          }
        })
      );

      const result = await detectFramework(tempDir);
      expect(result.backend).toBe('nestjs');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });
});
