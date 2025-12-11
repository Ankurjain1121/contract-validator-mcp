/**
 * @file server.ts
 * @description MCP server setup with tool registration and rate limiting
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { handleToolError } from './errors/error-handler.js';
import { RATE_LIMIT_PER_MINUTE } from './types/constants.js';

// Tool imports (will be created in Phase 1 continued)
import { scanProject } from './tools/scan-project.js';
import { compareContracts } from './tools/compare-contracts.js';
import { generateReport } from './tools/generate-report.js';
import { validateEndpoint } from './tools/validate-endpoint.js';
import { setupHooks } from './tools/setup-hooks.js';

/**
 * Rate limiting state
 */
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

/**
 * Checks rate limit for a tool
 *
 * @param {string} toolName - Tool name
 * @returns {boolean} True if within rate limit
 */
function checkRateLimit(toolName: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(toolName);

  if (!entry || now > entry.resetTime) {
    // Reset window
    rateLimitMap.set(toolName, {
      count: 1,
      resetTime: now + 60000, // 1 minute
    });
    return true;
  }

  if (entry.count >= RATE_LIMIT_PER_MINUTE) {
    return false;
  }

  entry.count++;
  return true;
}

/**
 * Creates and configures the MCP server
 *
 * @returns {Server} Configured MCP server instance
 */
export function createServer(): Server {
  const server = new Server(
    {
      name: 'contract-validator-mcp',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  /**
   * List available tools
   */
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'scan-project',
        description:
          'Scans a project directory to extract API endpoints and their contracts. Auto-detects framework if not specified.',
        inputSchema: {
          type: 'object',
          properties: {
            projectPath: {
              type: 'string',
              description: 'Path to project directory',
            },
            framework: {
              type: 'string',
              enum: ['express', 'fastapi', 'django', 'nestjs', 'flask', 'react'],
              description: 'Framework to parse (optional, auto-detected)',
            },
            includeTypes: {
              type: 'boolean',
              description: 'Include TypeScript/Python type information',
              default: true,
            },
          },
          required: ['projectPath'],
        },
      },
      {
        name: 'compare-contracts',
        description:
          'Compares backend and frontend API contracts to identify mismatches, missing endpoints, and type incompatibilities.',
        inputSchema: {
          type: 'object',
          properties: {
            backendPath: {
              type: 'string',
              description: 'Path to backend project',
            },
            frontendPath: {
              type: 'string',
              description: 'Path to frontend project',
            },
            backendFramework: {
              type: 'string',
              enum: ['express', 'fastapi', 'django', 'nestjs', 'flask'],
              description: 'Backend framework (optional)',
            },
            frontendFramework: {
              type: 'string',
              enum: ['react'],
              description: 'Frontend framework (optional)',
            },
            strict: {
              type: 'boolean',
              description: 'Enable strict type checking',
              default: false,
            },
          },
          required: ['backendPath', 'frontendPath'],
        },
      },
      {
        name: 'generate-report',
        description:
          'Generates a formatted report from a previous comparison result. Supports JSON, Markdown, and HTML formats.',
        inputSchema: {
          type: 'object',
          properties: {
            comparisonId: {
              type: 'string',
              description: 'UUID of comparison result',
            },
            format: {
              type: 'string',
              enum: ['json', 'markdown', 'html'],
              description: 'Output format',
              default: 'markdown',
            },
            outputPath: {
              type: 'string',
              description: 'File path to save report (optional)',
            },
            includeSourceLocations: {
              type: 'boolean',
              description: 'Include file paths and line numbers',
              default: true,
            },
          },
          required: ['comparisonId'],
        },
      },
      {
        name: 'validate-endpoint',
        description:
          'Validates a specific endpoint exists in backend with expected parameters and response schema.',
        inputSchema: {
          type: 'object',
          properties: {
            backendPath: {
              type: 'string',
              description: 'Path to backend project',
            },
            method: {
              type: 'string',
              enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
              description: 'HTTP method',
            },
            path: {
              type: 'string',
              description: 'Endpoint path (e.g., /api/users/:id)',
            },
            expectedParams: {
              type: 'object',
              description: 'Expected parameter types',
            },
            expectedResponse: {
              type: 'object',
              description: 'Expected response schema',
            },
          },
          required: ['backendPath', 'method', 'path'],
        },
      },
      {
        name: 'setup-hooks',
        description:
          'Installs Git hooks to automatically validate contracts on commit/push. Prevents breaking changes from being committed.',
        inputSchema: {
          type: 'object',
          properties: {
            projectPath: {
              type: 'string',
              description: 'Path to project directory',
            },
            hooks: {
              type: 'array',
              items: {
                type: 'string',
                enum: ['pre-commit', 'pre-push', 'post-merge'],
              },
              description: 'Git hooks to install',
            },
            autoFix: {
              type: 'boolean',
              description: 'Attempt to auto-fix mismatches',
              default: false,
            },
            blockOnError: {
              type: 'boolean',
              description: 'Block commits/pushes on validation errors',
              default: true,
            },
          },
          required: ['projectPath', 'hooks'],
        },
      },
    ],
  }));

  /**
   * Handle tool execution
   */
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    // Rate limiting
    if (!checkRateLimit(name)) {
      throw handleToolError(
        new Error(`Rate limit exceeded for ${name}`),
        name
      );
    }

    try {
      switch (name) {
        case 'scan-project':
          return await scanProject(args || {});

        case 'compare-contracts':
          return await compareContracts(args || {});

        case 'generate-report':
          return await generateReport(args || {});

        case 'validate-endpoint':
          return await validateEndpoint(args || {});

        case 'setup-hooks':
          return await setupHooks(args || {});

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      throw handleToolError(error, name);
    }
  });

  return server;
}

/**
 * Starts the MCP server with stdio transport
 */
export async function startServer(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);

  console.error('Contract Validator MCP server running on stdio');
}
