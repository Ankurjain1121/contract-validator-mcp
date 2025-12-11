/**
 * @file express.ts
 * @description Parser for Express.js backend routes to extract API endpoints and their schemas
 */

import * as babelParser from '@babel/parser';
import traverse, { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { BaseParser } from './base.js';
import { Endpoint, ParamDefinition, HttpMethod, SchemaType } from '../types/index.js';
import { ParseError } from '../errors/index.js';

/**
 * Supported HTTP methods for Express routes
 */
const SUPPORTED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * Parser for Express.js applications
 * Extracts routes, HTTP methods, parameters, and request body schemas
 */
export class ExpressParser extends BaseParser {
  /**
   * Parse all Express route files in the project
   * @returns Promise resolving to array of discovered endpoints
   */
  async parse(): Promise<Endpoint[]> {
    const patterns = [
      'src/routes/**/*.js',
      'src/routes/**/*.ts',
      'routes/**/*.js',
      'routes/**/*.ts',
      'server/routes/**/*.js',
      'server/routes/**/*.ts',
      'server/src/routes/**/*.js',
      'server/src/routes/**/*.ts'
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
          `Failed to parse Express file ${file}`,
          { file, error: error instanceof Error ? error.message : String(error) }
        );
      }
    }

    return endpoints;
  }

  /**
   * Parse a single Express route file
   * @param content - File content as string
   * @param filePath - Path to the file (for error reporting)
   * @returns Promise resolving to array of endpoints found in this file
   */
  private async parseFile(content: string, filePath: string): Promise<Endpoint[]> {
    let ast: t.File;

    try {
      ast = babelParser.parse(content, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx', 'decorators-legacy']
      });
    } catch (error) {
      throw new ParseError(
        'Failed to parse JavaScript/TypeScript',
        { file: filePath, error: error instanceof Error ? error.message : String(error) }
      );
    }

    const endpoints: Endpoint[] = [];
    const routerPrefixes = new Map<string, string>(); // router variable name -> prefix

    traverse(ast, {
      // Handle app.use('/prefix', router)
      CallExpression: (path: NodePath<t.CallExpression>) => {
        const { node } = path;

        // Check for app.use or router.use
        if (
          t.isMemberExpression(node.callee) &&
          t.isIdentifier(node.callee.property) &&
          node.callee.property.name === 'use' &&
          node.arguments.length >= 2 &&
          t.isStringLiteral(node.arguments[0])
        ) {
          const prefix = node.arguments[0].value;
          const routerArg = node.arguments[1];

          if (t.isIdentifier(routerArg)) {
            routerPrefixes.set(routerArg.name, prefix);
          }
        }

        // Extract route definitions: app.get(), router.post(), etc.
        if (
          t.isMemberExpression(node.callee) &&
          t.isIdentifier(node.callee.property) &&
          t.isIdentifier(node.callee.object)
        ) {
          const method = node.callee.property.name.toUpperCase();
          const objectName = node.callee.object.name;

          if (
            SUPPORTED_METHODS.includes(method) &&
            node.arguments.length >= 2 &&
            t.isStringLiteral(node.arguments[0])
          ) {
            const routePath = node.arguments[0].value;
            const prefix = routerPrefixes.get(objectName) || '';
            const fullPath = prefix + routePath;

            // Find the handler function (last argument)
            const handler = node.arguments[node.arguments.length - 1];

            const params: ParamDefinition[] = [];

            // Extract path parameters
            const pathParams = this.extractPathParams(fullPath);
            pathParams.forEach(name => {
              params.push({
                name,
                type: SchemaType.STRING,
                required: true,
                location: 'path'
              });
            });

            // Extract query params and body params from handler if it's a function
            if (t.isFunctionExpression(handler) || t.isArrowFunctionExpression(handler)) {
              const handlerParams = this.extractHandlerDetails(handler);
              params.push(...handlerParams);
            }

            const endpoint: Endpoint = {
              method: method as HttpMethod,
              path: fullPath,
              params,
              sourceLocation: {
                file: filePath,
                line: node.loc?.start.line || 0
              }
            };

            endpoints.push(endpoint);
          }
        }
      }
    });

    return endpoints;
  }

  /**
   * Extract path parameters from route path (e.g., /users/:id -> ['id'])
   * @param path - Route path string
   * @returns Array of path parameter names
   */
  private extractPathParams(path: string): string[] {
    const params: string[] = [];
    const segments = path.split('/');

    for (const segment of segments) {
      if (segment.startsWith(':')) {
        params.push(segment.slice(1));
      }
    }

    return params;
  }

  /**
   * Extract query params and request body from route handler function
   * Uses manual AST walking instead of traverse() since traverse requires Program/File nodes
   * @param handler - Function expression or arrow function node
   * @returns Array of parameter definitions
   */
  private extractHandlerDetails(
    handler: t.FunctionExpression | t.ArrowFunctionExpression
  ): ParamDefinition[] {
    const params: ParamDefinition[] = [];
    const queryParams = new Set<string>();
    const bodyFields = new Set<string>();

    // Manually walk the AST to find req.query.x, req.body.x, and destructuring patterns
    this.walkNode(handler, (node: t.Node) => {
      // Pattern 1: Direct access - req.query.something or req.body.something
      if (t.isMemberExpression(node)) {
        if (
          t.isMemberExpression(node.object) &&
          t.isIdentifier(node.object.object) &&
          node.object.object.name === 'req' &&
          t.isIdentifier(node.object.property) &&
          t.isIdentifier(node.property)
        ) {
          const accessType = node.object.property.name;
          const paramName = node.property.name;

          if (accessType === 'query') {
            queryParams.add(paramName);
          } else if (accessType === 'body') {
            bodyFields.add(paramName);
          }
        }
      }

      // Pattern 2: Destructuring - const { a, b } = req.query or req.body
      if (t.isVariableDeclarator(node)) {
        if (
          t.isObjectPattern(node.id) &&
          t.isMemberExpression(node.init) &&
          t.isIdentifier(node.init.object) &&
          node.init.object.name === 'req' &&
          t.isIdentifier(node.init.property)
        ) {
          const accessType = node.init.property.name;
          const properties = node.id.properties;

          for (const prop of properties) {
            if (t.isObjectProperty(prop) && t.isIdentifier(prop.key)) {
              const paramName = prop.key.name;
              if (accessType === 'query') {
                queryParams.add(paramName);
              } else if (accessType === 'body') {
                bodyFields.add(paramName);
              }
            }
          }
        }
      }
    });

    // Add query parameters
    queryParams.forEach(name => {
      params.push({
        name,
        type: SchemaType.STRING,
        required: false,
        location: 'query'
      });
    });

    // Add body fields
    bodyFields.forEach(name => {
      params.push({
        name,
        type: SchemaType.ANY,
        required: false,
        location: 'body'
      });
    });

    return params;
  }

  /**
   * Recursively walk AST nodes and call visitor for each node
   * @param node - Current AST node
   * @param visitor - Callback function for each node
   */
  private walkNode(node: t.Node | null | undefined, visitor: (node: t.Node) => void): void {
    if (!node) return;

    visitor(node);

    // Walk all child nodes
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'type') continue;

      const child = (node as unknown as Record<string, unknown>)[key];

      if (Array.isArray(child)) {
        for (const item of child) {
          if (item && typeof item === 'object' && 'type' in item) {
            this.walkNode(item as t.Node, visitor);
          }
        }
      } else if (child && typeof child === 'object' && 'type' in child) {
        this.walkNode(child as t.Node, visitor);
      }
    }
  }
}
