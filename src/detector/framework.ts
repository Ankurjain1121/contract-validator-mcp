/**
 * @file framework.ts
 * @description Detects backend and frontend frameworks from project files
 */

import { promises as fs } from 'fs';
import { join } from 'path';
import { DetectedFrameworks } from '../types/index.js';
import { FrameworkDetectionError } from '../errors/index.js';

/**
 * Framework detection patterns
 */
const FRAMEWORK_PATTERNS = {
  // Backend frameworks
  express: {
    files: ['package.json'],
    dependencies: ['express'],
    patterns: [/require\(['"]express['"]\)/, /from ['"]express['"]/],
  },
  fastapi: {
    files: ['requirements.txt', 'pyproject.toml', 'setup.py'],
    dependencies: ['fastapi'],
    patterns: [/from fastapi import/, /import fastapi/],
  },
  django: {
    files: ['requirements.txt', 'manage.py', 'settings.py'],
    dependencies: ['django', 'Django'],
    patterns: [/django\./, /from django/],
  },
  nestjs: {
    files: ['package.json', 'nest-cli.json'],
    dependencies: ['@nestjs/core'],
    patterns: [/@nestjs\//, /import.*@nestjs/],
  },
  flask: {
    files: ['requirements.txt', 'pyproject.toml'],
    dependencies: ['flask', 'Flask'],
    patterns: [/from flask import/, /import flask/],
  },
  // Frontend frameworks
  react: {
    files: ['package.json'],
    dependencies: ['react'],
    patterns: [/from ['"]react['"]/, /import.*react/],
  },
};

/**
 * Checks if a file exists
 *
 * @param {string} filePath - File path to check
 * @returns {Promise<boolean>} True if file exists
 */
async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads and checks package.json for dependencies
 *
 * @param {string} projectPath - Project directory
 * @param {string[]} deps - Dependencies to check
 * @returns {Promise<boolean>} True if any dependency found
 */
async function checkPackageJson(
  projectPath: string,
  deps: string[]
): Promise<boolean> {
  const packagePath = join(projectPath, 'package.json');
  if (!(await fileExists(packagePath))) {
    return false;
  }

  try {
    const content = await fs.readFile(packagePath, 'utf-8');
    const pkg = JSON.parse(content);
    const allDeps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };

    return deps.some((dep) => dep in allDeps);
  } catch {
    return false;
  }
}

/**
 * Reads and checks Python requirements for dependencies
 *
 * @param {string} projectPath - Project directory
 * @param {string[]} deps - Dependencies to check
 * @returns {Promise<boolean>} True if any dependency found
 */
async function checkRequirementsTxt(
  projectPath: string,
  deps: string[]
): Promise<boolean> {
  const reqPath = join(projectPath, 'requirements.txt');
  if (!(await fileExists(reqPath))) {
    return false;
  }

  try {
    const content = await fs.readFile(reqPath, 'utf-8');
    const lowerContent = content.toLowerCase();
    return deps.some((dep) => lowerContent.includes(dep.toLowerCase()));
  } catch {
    return false;
  }
}

/**
 * Detects framework from project directory
 *
 * @param {string} projectPath - Path to project directory
 * @returns {Promise<DetectedFrameworks>} Detected frameworks
 * @throws {FrameworkDetectionError} If no framework detected
 *
 * @example
 * const frameworks = await detectFramework('/path/to/project');
 * // Returns: { backend: 'express', frontend: null }
 */
export async function detectFramework(
  projectPath: string
): Promise<DetectedFrameworks> {
  const detected: DetectedFrameworks = {
    backend: null,
    frontend: null,
    confidence: 0,
  };

  let detectionCount = 0;

  // Check each framework
  for (const [framework, config] of Object.entries(FRAMEWORK_PATTERNS)) {
    let score = 0;

    // Check for indicator files
    for (const file of config.files) {
      if (await fileExists(join(projectPath, file))) {
        score += 1;
      }
    }

    // Check dependencies
    if (config.files.includes('package.json')) {
      if (await checkPackageJson(projectPath, config.dependencies)) {
        score += 2;
      }
    } else if (
      config.files.includes('requirements.txt') ||
      config.files.includes('pyproject.toml')
    ) {
      if (await checkRequirementsTxt(projectPath, config.dependencies)) {
        score += 2;
      }
    }

    // If strong signal, mark as detected
    if (score >= 2) {
      detectionCount++;
      if (framework === 'react') {
        detected.frontend = framework;
      } else {
        detected.backend = framework;
      }
    }
  }

  // Calculate confidence
  if (detectionCount > 0) {
    detected.confidence = Math.min(detectionCount / 2, 1);
  }

  // Require at least one framework
  if (!detected.backend && !detected.frontend) {
    throw new FrameworkDetectionError(
      'Could not detect any supported framework',
      { projectPath, checkedPatterns: Object.keys(FRAMEWORK_PATTERNS) }
    );
  }

  return detected;
}
