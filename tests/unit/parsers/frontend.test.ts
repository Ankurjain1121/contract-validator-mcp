/**
 * @file frontend.test.ts
 * @description Unit tests for frontend API call parser (axios, fetch)
 */

import { describe, test, expect, beforeAll } from 'bun:test';
import { FrontendParser } from '../../../src/parsers/frontend.js';
import path from 'path';

describe('FrontendParser', () => {
  let parser: FrontendParser;
  const fixturesPath = path.resolve(__dirname, '../../fixtures/react-sample');

  beforeAll(() => {
    parser = new FrontendParser(fixturesPath);
  });

  test('should parse frontend API calls', async () => {
    const endpoints = await parser.parse();
    expect(endpoints.length).toBeGreaterThan(0);
  });

  test('should extract axios.get() calls', async () => {
    const endpoints = await parser.parse();
    const getRoutes = endpoints.filter(e => e.method === 'GET');
    expect(getRoutes.length).toBeGreaterThanOrEqual(3);
  });

  test('should extract axios.post() calls', async () => {
    const endpoints = await parser.parse();
    const postRoutes = endpoints.filter(e => e.method === 'POST');
    expect(postRoutes.length).toBeGreaterThanOrEqual(2);
  });

  test('should extract path parameters from template literals', async () => {
    const endpoints = await parser.parse();
    const userByIdRoute = endpoints.find(e =>
      e.path.includes('/users/:') && e.method === 'GET'
    );

    expect(userByIdRoute).toBeDefined();
  });

  test('should extract query parameters from params object', async () => {
    const endpoints = await parser.parse();
    const searchRoute = endpoints.find(e =>
      e.path.includes('/search') && e.method === 'GET'
    );

    expect(searchRoute).toBeDefined();
    // Check if params were extracted - might include 'q' or 'query'
    const hasQueryParams = searchRoute?.params.some(p => p.location === 'query');
    expect(hasQueryParams).toBe(true);
  });

  test('should extract body parameters from POST calls', async () => {
    const endpoints = await parser.parse();
    const createUserRoute = endpoints.find(e =>
      e.path.includes('/users') && e.method === 'POST' && !e.path.includes(':')
    );

    expect(createUserRoute).toBeDefined();
    const bodyParams = createUserRoute?.params.filter(p => p.location === 'body') || [];
    expect(bodyParams.length).toBeGreaterThanOrEqual(1);
  });

  test('should extract fetch() calls', async () => {
    const endpoints = await parser.parse();
    const fetchRoutes = endpoints.filter(e =>
      e.path.includes('/api/posts') || e.path.includes('/profile')
    );
    expect(fetchRoutes.length).toBeGreaterThanOrEqual(1);
  });

  test('should extract axios config object calls', async () => {
    const endpoints = await parser.parse();
    const loginRoute = endpoints.find(e =>
      e.path.includes('/auth/login') && e.method === 'POST'
    );

    expect(loginRoute).toBeDefined();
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

  test('should include source location', async () => {
    const endpoints = await parser.parse();
    const firstEndpoint = endpoints[0];

    expect(firstEndpoint.sourceLocation).toBeDefined();
    expect(firstEndpoint.sourceLocation.file).toContain('api.js');
    expect(firstEndpoint.sourceLocation.line).toBeGreaterThan(0);
  });

  test('should normalize paths (remove protocol and domain)', async () => {
    const endpoints = await parser.parse();
    // All paths should start with /
    endpoints.forEach(e => {
      expect(e.path.startsWith('/')).toBe(true);
    });
    // No paths should contain protocol
    endpoints.forEach(e => {
      expect(e.path.includes('http://')).toBe(false);
      expect(e.path.includes('https://')).toBe(false);
    });
  });
});
