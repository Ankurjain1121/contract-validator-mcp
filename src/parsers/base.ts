/**
 * @file base.ts
 * @description Abstract base class for parsing backend and frontend code to extract API contracts
 */

import { glob } from 'glob';
import { readFile } from 'fs/promises';
import { Endpoint } from '../types/index.js';

/**
 * Abstract base parser class that all specific parsers extend
 * Provides common functionality for file discovery and reading
 */
export abstract class BaseParser {
  protected projectPath: string;

  /**
   * Creates a new parser instance
   * @param projectPath - Absolute path to the project root directory
   */
  constructor(projectPath: string) {
    this.projectPath = projectPath;
  }

  /**
   * Main parsing method that must be implemented by subclasses
   * @returns Promise resolving to array of discovered endpoints
   */
  abstract parse(): Promise<Endpoint[]>;

  /**
   * Finds all files matching the given glob patterns
   * @param patterns - Array of glob patterns (e.g., ['src/**\/*.ts', 'routes/**\/*.js'])
   * @returns Promise resolving to array of absolute file paths
   */
  protected async getSourceFiles(patterns: string[]): Promise<string[]> {
    const allFiles: string[] = [];

    for (const pattern of patterns) {
      try {
        const files = await glob(pattern, {
          cwd: this.projectPath,
          absolute: true,
          ignore: [
            '**/node_modules/**',
            '**/dist/**',
            '**/build/**',
            '**/*.test.*',
            '**/*.spec.*'
          ]
        });
        allFiles.push(...files);
      } catch (error) {
        // Continue with other patterns if one fails
        console.warn(`Failed to glob pattern ${pattern}:`, error);
      }
    }

    return [...new Set(allFiles)]; // Remove duplicates
  }

  /**
   * Reads the content of a file
   * @param filePath - Absolute path to the file
   * @returns Promise resolving to file content as string
   */
  protected async readFileContent(filePath: string): Promise<string> {
    try {
      return await readFile(filePath, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to read file ${filePath}: ${error}`);
    }
  }
}
