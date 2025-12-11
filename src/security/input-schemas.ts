/**
 * @file input-schemas.ts
 * @description Zod schemas for validating tool input parameters
 */

import { z } from 'zod';

/**
 * Schema for scan-project tool
 */
export const scanProjectSchema = z.object({
  projectPath: z.string().min(1, 'Project path is required'),
  framework: z.enum(['express', 'fastapi', 'django', 'nestjs', 'flask', 'react'])
    .optional()
    .describe('Framework to parse (auto-detected if omitted)'),
  includeTypes: z.boolean()
    .optional()
    .default(true)
    .describe('Include TypeScript/Python type information'),
});

/**
 * Schema for compare-contracts tool
 */
export const compareContractsSchema = z.object({
  backendPath: z.string().min(1, 'Backend path is required'),
  frontendPath: z.string().min(1, 'Frontend path is required'),
  backendFramework: z.enum(['express', 'fastapi', 'django', 'nestjs', 'flask'])
    .optional()
    .describe('Backend framework (auto-detected if omitted)'),
  frontendFramework: z.enum(['react'])
    .optional()
    .describe('Frontend framework (auto-detected if omitted)'),
  strict: z.boolean()
    .optional()
    .default(false)
    .describe('Enable strict type checking'),
});

/**
 * Schema for generate-report tool
 */
export const generateReportSchema = z.object({
  comparisonId: z.string()
    .uuid('Invalid comparison ID format')
    .describe('UUID of previous comparison result'),
  format: z.enum(['json', 'markdown', 'html'])
    .optional()
    .default('markdown')
    .describe('Output format for the report'),
  outputPath: z.string()
    .optional()
    .describe('File path to save report (stdout if omitted)'),
  includeSourceLocations: z.boolean()
    .optional()
    .default(true)
    .describe('Include file paths and line numbers in report'),
});

/**
 * Schema for validate-endpoint tool
 */
export const validateEndpointSchema = z.object({
  backendPath: z.string().min(1, 'Backend path is required'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
    .describe('HTTP method'),
  path: z.string()
    .regex(/^\//, 'Path must start with /')
    .describe('Endpoint path (e.g., /api/users/:id)'),
  expectedParams: z.record(z.enum(['string', 'number', 'boolean', 'object', 'array']))
    .optional()
    .describe('Expected parameter types'),
  expectedResponse: z.record(z.any())
    .optional()
    .describe('Expected response schema'),
});

/**
 * Schema for setup-hooks tool
 */
export const setupHooksSchema = z.object({
  projectPath: z.string().min(1, 'Project path is required'),
  hooks: z.array(z.enum(['pre-commit', 'pre-push', 'post-merge']))
    .min(1, 'At least one hook type is required')
    .describe('Git hooks to install'),
  autoFix: z.boolean()
    .optional()
    .default(false)
    .describe('Attempt to auto-fix mismatches'),
  blockOnError: z.boolean()
    .optional()
    .default(true)
    .describe('Block commits/pushes if validation fails'),
});

/**
 * Type exports for TypeScript consumers
 */
export type ScanProjectInput = z.infer<typeof scanProjectSchema>;
export type CompareContractsInput = z.infer<typeof compareContractsSchema>;
export type GenerateReportInput = z.infer<typeof generateReportSchema>;
export type ValidateEndpointInput = z.infer<typeof validateEndpointSchema>;
export type SetupHooksInput = z.infer<typeof setupHooksSchema>;
