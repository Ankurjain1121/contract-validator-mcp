/**
 * @file express.test.ts
 * @description Unit tests for Express.js route parser
 */

import { describe, test, expect, beforeAll } from 'bun:test';
import { ExpressParser } from '../../../src/parsers/express.js';
import path from 'path';

describe('ExpressParser', () => {
  let parser: ExpressParser;
  const fixturesPath = path.resolve(__dirname, '../../fixtures/express-sample');

  beforeAll(() => {
    parser = new ExpressParser(fixturesPath);
  });

  test('should parse Express route file', async () => {
    const endpoints = await parser.parse();
    expect(endpoints.length).toBeGreaterThan(0);
  });

  test('should extract GET routes', async () => {
    const endpoints = await parser.parse();
    const getRoutes = endpoints.filter(e => e.method === 'GET');
    expect(getRoutes.length).toBeGreaterThanOrEqual(4);
  });

  test('should extract POST routes', async () => {
    const endpoints = await parser.parse();
    const postRoutes = endpoints.filter(e => e.method === 'POST');
    expect(postRoutes.length).toBeGreaterThanOrEqual(2);
  });

  test('should extract path parameters', async () => {
    const endpoints = await parser.parse();
    const userByIdRoute = endpoints.find(e =>
      e.path.includes('/users/:id') && e.method === 'GET'
    );

    expect(userByIdRoute).toBeDefined();
    expect(userByIdRoute?.params.some(p => p.name === 'id' && p.location === 'path')).toBe(true);
  });

  test('should extract multiple path parameters', async () => {
    const endpoints = await parser.parse();
    const nestedRoute = endpoints.find(e =>
      e.path.includes('/organizations/:orgId/projects/:projectId')
    );

    expect(nestedRoute).toBeDefined();
    const pathParams = nestedRoute?.params.filter(p => p.location === 'path') || [];
    expect(pathParams.length).toBe(2);
    expect(pathParams.some(p => p.name === 'orgId')).toBe(true);
    expect(pathParams.some(p => p.name === 'projectId')).toBe(true);
  });

  test('should extract query parameters', async () => {
    const endpoints = await parser.parse();
    const searchRoute = endpoints.find(e =>
      e.path.includes('/search') && e.method === 'GET'
    );

    expect(searchRoute).toBeDefined();
    const queryParams = searchRoute?.params.filter(p => p.location === 'query') || [];
    expect(queryParams.length).toBeGreaterThanOrEqual(1);
  });

  test('should extract body fields', async () => {
    const endpoints = await parser.parse();
    const createUserRoute = endpoints.find(e =>
      e.path.includes('/users') && e.method === 'POST' && !e.path.includes(':')
    );

    expect(createUserRoute).toBeDefined();
    const bodyParams = createUserRoute?.params.filter(p => p.location === 'body') || [];
    expect(bodyParams.length).toBeGreaterThanOrEqual(1);
  });

  test('should include source location', async () => {
    const endpoints = await parser.parse();
    const firstEndpoint = endpoints[0];

    expect(firstEndpoint.sourceLocation).toBeDefined();
    expect(firstEndpoint.sourceLocation.file).toContain('routes.js');
    expect(firstEndpoint.sourceLocation.line).toBeGreaterThan(0);
  });

  test('should handle all HTTP methods', async () => {
    const endpoints = await parser.parse();
    const methods = new Set(endpoints.map(e => e.method));

    expect(methods.has('GET')).toBe(true);
    expect(methods.has('POST')).toBe(true);
    expect(methods.has('PUT')).toBe(true);
    expect(methods.has('DELETE')).toBe(true);
    expect(methods.has('PATCH')).toBe(true);
  });
});
