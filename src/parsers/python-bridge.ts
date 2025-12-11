/**
 * @file python-bridge.ts
 * @description Bridge to Python parsers for FastAPI, Django, and Flask frameworks using Bun.spawn
 */

import { z } from 'zod';
import path from 'path';
import { Endpoint, HttpMethod, SchemaType } from '../types/index.js';

// Zod schema for Python script output validation
const pythonEndpointSchema = z.object({
  method: z.string(),
  path: z.string(),
  pathParams: z.array(z.object({
    name: z.string(),
    type: z.string(),
    required: z.boolean(),
  })).optional(),
  queryParams: z.array(z.object({
    name: z.string(),
    type: z.string(),
    required: z.boolean(),
  })).optional(),
  requestBody: z.object({
    type: z.string(),
    required: z.boolean(),
  }).nullable().optional(),
  source: z.object({
    file: z.string(),
    line: z.number(),
  }).optional(),
});

const pythonOutputSchema = z.object({
  endpoints: z.array(pythonEndpointSchema),
});

type PythonFramework = 'fastapi' | 'django' | 'flask';

interface PythonBridgeOptions {
  timeout?: number;
  pythonPath?: string;
}

/**
 * Execute Python script using Bun.spawn and parse JSON output
 */
async function executePythonScript(
  scriptPath: string,
  args: string[],
  options: PythonBridgeOptions = {}
): Promise<unknown> {
  const { timeout = 30000, pythonPath = 'python' } = options;

  const proc = Bun.spawn([pythonPath, scriptPath, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      proc.kill();
      reject(new Error('Python script timeout after ' + timeout + 'ms'));
    }, timeout);
  });

  const resultPromise = (async () => {
    const stdout = await new Response(proc.stdout).text();
    const stderr = await new Response(proc.stderr).text();
    const exitCode = await proc.exited;

    if (exitCode !== 0) {
      throw new Error('Python script exited with code ' + exitCode + '\nStderr: ' + stderr);
    }

    try {
      return JSON.parse(stdout);
    } catch (err) {
      throw new Error('Failed to parse Python output as JSON: ' + err + '\nOutput: ' + stdout);
    }
  })();

  return Promise.race([resultPromise, timeoutPromise]);
}

/**
 * Map string to HttpMethod enum
 */
function mapToHttpMethod(method: string): HttpMethod {
  const methodMap: Record<string, HttpMethod> = {
    'GET': HttpMethod.GET,
    'POST': HttpMethod.POST,
    'PUT': HttpMethod.PUT,
    'PATCH': HttpMethod.PATCH,
    'DELETE': HttpMethod.DELETE,
  };
  return methodMap[method.toUpperCase()] || HttpMethod.GET;
}

/**
 * Map string to SchemaType enum
 */
function mapToSchemaType(typeStr: string): SchemaType {
  const typeMap: Record<string, SchemaType> = {
    'string': SchemaType.STRING,
    'number': SchemaType.NUMBER,
    'integer': SchemaType.NUMBER,
    'boolean': SchemaType.BOOLEAN,
    'object': SchemaType.OBJECT,
    'array': SchemaType.ARRAY,
  };
  return typeMap[typeStr.toLowerCase()] || SchemaType.ANY;
}

/**
 * Convert Python parser output to Endpoint format
 */
function convertPythonEndpoint(pythonEndpoint: z.infer<typeof pythonEndpointSchema>): Endpoint {
  const params = [
    ...(pythonEndpoint.pathParams || []).map(p => ({
      name: p.name,
      type: mapToSchemaType(p.type),
      required: p.required,
      location: 'path' as const,
    })),
    ...(pythonEndpoint.queryParams || []).map(p => ({
      name: p.name,
      type: mapToSchemaType(p.type),
      required: p.required,
      location: 'query' as const,
    })),
  ];

  return {
    method: mapToHttpMethod(pythonEndpoint.method),
    path: pythonEndpoint.path,
    params,
    sourceLocation: pythonEndpoint.source || { file: 'unknown', line: 0 },
  };
}

/**
 * Parse Python project using appropriate framework parser
 */
export async function parsePythonProject(
  framework: PythonFramework,
  projectPath: string,
  options: PythonBridgeOptions = {}
): Promise<Endpoint[]> {
  const validFrameworks: PythonFramework[] = ['fastapi', 'django', 'flask'];
  if (!validFrameworks.includes(framework)) {
    throw new Error('Invalid framework: ' + framework + '. Must be one of: fastapi, django, flask');
  }

  const scriptName = framework + '_parser.py';
  const scriptPath = path.resolve(import.meta.dir, '../../python', scriptName);

  try {
    const rawOutput = await executePythonScript(scriptPath, [projectPath], options);
    const validatedOutput = pythonOutputSchema.parse(rawOutput);
    return validatedOutput.endpoints.map(convertPythonEndpoint);
  } catch (err) {
    if (err instanceof z.ZodError) {
      throw new Error('Python script output validation failed: ' + err.message);
    }
    throw err;
  }
}

/**
 * Check if Python is available on the system
 */
export async function checkPythonAvailable(pythonPath = 'python'): Promise<boolean> {
  try {
    const proc = Bun.spawn([pythonPath, '--version'], {
      stdout: 'ignore',
      stderr: 'ignore',
    });
    const exitCode = await proc.exited;
    return exitCode === 0;
  } catch {
    return false;
  }
}
