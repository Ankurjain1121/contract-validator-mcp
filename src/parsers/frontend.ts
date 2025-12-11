/**
 * @file frontend.ts
 * @description Parser for frontend API calls (axios, fetch) to extract client-side API usage
 */

import * as babelParser from '@babel/parser';
import traverse, { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { BaseParser } from './base.js';
import { Endpoint, ParamDefinition, HttpMethod, SchemaType } from '../types/index.js';
import { ParseError } from '../errors/index.js';

/**
 * Supported HTTP methods for API calls
 */
const SUPPORTED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * Parser for frontend applications (React, Vue, etc.)
 * Extracts API calls made via axios, fetch, or custom API clients
 */
export class FrontendParser extends BaseParser {
  /**
   * Parse all frontend source files for API calls
   * @returns Promise resolving to array of discovered endpoints
   */
  async parse(): Promise<Endpoint[]> {
    const patterns = [
      'src/**/*.js',
      'src/**/*.ts',
      'src/**/*.jsx',
      'src/**/*.tsx',
      'client/src/**/*.js',
      'client/src/**/*.ts',
      'client/src/**/*.jsx',
      'client/src/**/*.tsx'
    ];

    const files = await this.getSourceFiles(patterns);
    const endpoints: Endpoint[] = [];

    for (const file of files) {
      try {
        const content = await this.readFileContent(file);
        const fileEndpoints = await this.parseFile(content, file);
        endpoints.push(...fileEndpoints);
      } catch (error) {
        throw new ParseError(
          `Failed to parse frontend file ${file}`,
          { file, error: error instanceof Error ? error.message : String(error) }
        );
      }
    }

    return endpoints;
  }

  /**
   * Parse a single frontend file for API calls
   * @param content - File content as string
   * @param filePath - Path to the file (for error reporting)
   * @returns Promise resolving to array of endpoints found in this file
   */
  private async parseFile(content: string, filePath: string): Promise<Endpoint[]> {
    let ast: t.File;

    try {
      ast = babelParser.parse(content, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx']
      });
    } catch (error) {
      throw new ParseError(
        'Failed to parse JavaScript/TypeScript',
        { file: filePath, error: error instanceof Error ? error.message : String(error) }
      );
    }

    const endpoints: Endpoint[] = [];

    traverse(ast, {
      CallExpression: (path: NodePath<t.CallExpression>) => {
        const { node } = path;

        // axios.get(), axios.post(), etc.
        if (t.isMemberExpression(node.callee)) {
          const endpoint = this.parseAxiosCall(node, filePath);
          if (endpoint) {
            endpoints.push(endpoint);
          }
        }

        // fetch() calls
        if (t.isIdentifier(node.callee) && node.callee.name === 'fetch') {
          const endpoint = this.parseFetchCall(node, filePath);
          if (endpoint) {
            endpoints.push(endpoint);
          }
        }

        // axios({ method: 'GET', url: '...' })
        if (t.isIdentifier(node.callee) && node.callee.name === 'axios') {
          const endpoint = this.parseAxiosConfigCall(node, filePath);
          if (endpoint) {
            endpoints.push(endpoint);
          }
        }
      }
    });

    return endpoints;
  }

  /**
   * Parse axios method calls: axios.get('/path', config)
   * @param node - CallExpression node
   * @param filePath - Source file path
   * @returns Endpoint or null if not a valid axios call
   */
  private parseAxiosCall(node: t.CallExpression, filePath: string): Endpoint | null {
    if (!t.isMemberExpression(node.callee)) return null;

    const { object, property } = node.callee;

    // Check if it's axios.METHOD or api.METHOD
    if (
      !t.isIdentifier(object) ||
      (!['axios', 'api'].includes(object.name)) ||
      !t.isIdentifier(property)
    ) {
      return null;
    }

    const method = property.name.toUpperCase();
    if (!SUPPORTED_METHODS.includes(method)) {
      return null;
    }

    // First argument should be the URL
    if (node.arguments.length === 0) return null;

    const urlArg = node.arguments[0];
    let path = '';

    if (t.isStringLiteral(urlArg)) {
      path = urlArg.value;
    } else if (t.isTemplateLiteral(urlArg)) {
      path = this.extractTemplateLiteralPath(urlArg);
    } else {
      // Dynamic path, can't extract
      return null;
    }

    const params: ParamDefinition[] = [];

    // Second argument (for POST/PUT/PATCH) is the data
    if (['POST', 'PUT', 'PATCH'].includes(method) && node.arguments.length >= 2) {
      const dataArg = node.arguments[1];
      const bodyParams = this.extractRequestBodyParams(dataArg);
      params.push(...bodyParams);
    }

    // Config object (last argument) may contain params
    const configArg = node.arguments[node.arguments.length - 1];
    if (t.isObjectExpression(configArg)) {
      const queryParams = this.extractQueryParams(configArg);
      params.push(...queryParams);
    }

    return {
      method: method as HttpMethod,
      path: this.normalizePath(path),
      params,
      sourceLocation: {
        file: filePath,
        line: node.loc?.start.line || 0
      }
    };
  }

  /**
   * Parse fetch calls: fetch('/path', { method: 'POST', body: ... })
   * @param node - CallExpression node
   * @param filePath - Source file path
   * @returns Endpoint or null if not a valid fetch call
   */
  private parseFetchCall(node: t.CallExpression, filePath: string): Endpoint | null {
    if (node.arguments.length === 0) return null;

    const urlArg = node.arguments[0];
    let path = '';

    if (t.isStringLiteral(urlArg)) {
      path = urlArg.value;
    } else if (t.isTemplateLiteral(urlArg)) {
      path = this.extractTemplateLiteralPath(urlArg);
    } else {
      return null;
    }

    let method: HttpMethod = HttpMethod.GET;
    const params: ParamDefinition[] = [];

    // Check for options object
    if (node.arguments.length >= 2 && t.isObjectExpression(node.arguments[1])) {
      const options = node.arguments[1];

      for (const prop of options.properties) {
        if (t.isObjectProperty(prop) && t.isIdentifier(prop.key)) {
          if (prop.key.name === 'method' && t.isStringLiteral(prop.value)) {
            const methodStr = prop.value.value.toUpperCase();
            if (SUPPORTED_METHODS.includes(methodStr)) {
              method = methodStr as HttpMethod;
            }
          }

          if (prop.key.name === 'body') {
            const bodyParams = this.extractRequestBodyParams(prop.value);
            params.push(...bodyParams);
          }
        }
      }
    }

    return {
      method,
      path: this.normalizePath(path),
      params,
      sourceLocation: {
        file: filePath,
        line: node.loc?.start.line || 0
      }
    };
  }

  /**
   * Parse axios config object calls: axios({ method: 'GET', url: '...' })
   * @param node - CallExpression node
   * @param filePath - Source file path
   * @returns Endpoint or null if not a valid axios config call
   */
  private parseAxiosConfigCall(node: t.CallExpression, filePath: string): Endpoint | null {
    if (node.arguments.length === 0 || !t.isObjectExpression(node.arguments[0])) {
      return null;
    }

    const config = node.arguments[0];
    let method: HttpMethod = HttpMethod.GET;
    let path = '';
    const params: ParamDefinition[] = [];

    for (const prop of config.properties) {
      if (t.isObjectProperty(prop) && t.isIdentifier(prop.key)) {
        if (prop.key.name === 'method' && t.isStringLiteral(prop.value)) {
          const methodStr = prop.value.value.toUpperCase();
          if (SUPPORTED_METHODS.includes(methodStr)) {
            method = methodStr as HttpMethod;
          }
        }

        if (prop.key.name === 'url') {
          if (t.isStringLiteral(prop.value)) {
            path = prop.value.value;
          } else if (t.isTemplateLiteral(prop.value)) {
            path = this.extractTemplateLiteralPath(prop.value);
          }
        }

        if (prop.key.name === 'data') {
          const bodyParams = this.extractRequestBodyParams(prop.value);
          params.push(...bodyParams);
        }

        if (prop.key.name === 'params' && t.isObjectExpression(prop.value)) {
          const queryParams = this.extractQueryParams(prop.value);
          params.push(...queryParams);
        }
      }
    }

    if (!path) return null;

    return {
      method,
      path: this.normalizePath(path),
      params,
      sourceLocation: {
        file: filePath,
        line: node.loc?.start.line || 0
      }
    };
  }

  /**
   * Extract path from template literal (e.g., `/users/${id}` -> '/users/:id')
   * @param node - TemplateLiteral node
   * @returns Normalized path string
   */
  private extractTemplateLiteralPath(node: t.TemplateLiteral): string {
    let path = '';

    for (let i = 0; i < node.quasis.length; i++) {
      path += node.quasis[i].value.raw;
      if (i < node.expressions.length) {
        // Replace expression with parameter placeholder
        const expr = node.expressions[i];
        if (t.isIdentifier(expr)) {
          path += `:${expr.name}`;
        } else {
          path += ':param';
        }
      }
    }

    return path;
  }

  /**
   * Extract request body parameters from data argument
   * @param node - AST node representing the data
   * @returns Array of parameter definitions for body fields
   */
  private extractRequestBodyParams(node: t.Node): ParamDefinition[] {
    const params: ParamDefinition[] = [];

    if (t.isObjectExpression(node)) {
      for (const prop of node.properties) {
        if (t.isObjectProperty(prop)) {
          let key = '';

          if (t.isIdentifier(prop.key)) {
            key = prop.key.name;
          } else if (t.isStringLiteral(prop.key)) {
            key = prop.key.value;
          }

          if (key) {
            params.push({
              name: key,
              type: SchemaType.ANY,
              required: false,
              location: 'body'
            });
          }
        }
      }
    }

    return params;
  }

  /**
   * Extract query parameter definitions from params object
   * @param node - ObjectExpression node
   * @returns Array of parameter definitions for query params
   */
  private extractQueryParams(node: t.ObjectExpression): ParamDefinition[] {
    const params: ParamDefinition[] = [];

    for (const prop of node.properties) {
      if (t.isObjectProperty(prop)) {
        let key = '';

        if (t.isIdentifier(prop.key)) {
          key = prop.key.name;
        } else if (t.isStringLiteral(prop.key)) {
          key = prop.key.value;
        }

        if (key) {
          params.push({
            name: key,
            type: SchemaType.STRING,
            required: false,
            location: 'query'
          });
        }
      }
    }

    return params;
  }

  /**
   * Normalize path by removing base URL and query strings
   * @param path - Raw path string
   * @returns Normalized path
   */
  private normalizePath(path: string): string {
    // Remove protocol and domain
    path = path.replace(/^https?:\/\/[^/]+/, '');

    // Remove query string
    const queryIndex = path.indexOf('?');
    if (queryIndex !== -1) {
      path = path.slice(0, queryIndex);
    }

    // Ensure starts with /
    if (!path.startsWith('/')) {
      path = '/' + path;
    }

    return path;
  }
}
