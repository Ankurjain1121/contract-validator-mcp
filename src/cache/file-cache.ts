/**
 * @file file-cache.ts
 * @description LRU cache for parsed contract results with hash-based invalidation
 */

import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import { ScanResult, CacheEntry } from '../types/index.js';
import { MAX_CACHE_ENTRIES } from '../types/constants.js';

/**
 * LRU cache storage
 */
const cache = new Map<string, CacheEntry>();

/**
 * Access order for LRU eviction
 */
const accessOrder: string[] = [];

/**
 * Computes hash of file contents for cache invalidation
 *
 * @param {string} filePath - File path to hash
 * @returns {Promise<string>} SHA256 hash
 */
async function computeFileHash(filePath: string): Promise<string> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return createHash('sha256').update(content).digest('hex');
  } catch {
    // Return timestamp as fallback
    return Date.now().toString();
  }
}

/**
 * Evicts least recently used entry if cache is full
 */
function evictLRU(): void {
  if (cache.size >= MAX_CACHE_ENTRIES && accessOrder.length > 0) {
    const lruKey = accessOrder.shift();
    if (lruKey) {
      cache.delete(lruKey);
    }
  }
}

/**
 * Updates access order for LRU tracking
 *
 * @param {string} key - Cache key
 */
function updateAccessOrder(key: string): void {
  // Remove if exists
  const index = accessOrder.indexOf(key);
  if (index > -1) {
    accessOrder.splice(index, 1);
  }
  // Add to end (most recent)
  accessOrder.push(key);
}

/**
 * Retrieves cached result or executes parser function
 *
 * @param {string} projectPath - Project path (cache key)
 * @param {() => Promise<ScanResult>} parseFn - Parser function to execute on cache miss
 * @returns {Promise<ScanResult>} Cached or fresh scan result
 *
 * @example
 * const result = await getCachedOrParse('/path/to/project', async () => {
 *   // Parse logic here
 *   return scanResult;
 * });
 */
export async function getCachedOrParse(
  projectPath: string,
  parseFn: () => Promise<ScanResult>
): Promise<ScanResult> {
  const cacheKey = projectPath;

  // Check if cached
  const cached = cache.get(cacheKey);
  if (cached) {
    // Validate hash
    const currentHash = await computeFileHash(projectPath);
    if (currentHash === cached.hash) {
      // Cache hit
      updateAccessOrder(cacheKey);
      return cached.result;
    }

    // Hash mismatch, invalidate
    cache.delete(cacheKey);
  }

  // Cache miss - execute parser
  const result = await parseFn();

  // Compute hash and store
  const hash = await computeFileHash(projectPath);
  evictLRU();

  cache.set(cacheKey, {
    hash,
    result,
    timestamp: Date.now(),
  });

  updateAccessOrder(cacheKey);

  return result;
}

/**
 * Clears all cached entries
 *
 * @example
 * clearCache();
 */
export function clearCache(): void {
  cache.clear();
  accessOrder.length = 0;
}

/**
 * Gets cache statistics
 *
 * @returns {object} Cache statistics
 */
export function getCacheStats(): {
  size: number;
  maxSize: number;
  entries: string[];
} {
  return {
    size: cache.size,
    maxSize: MAX_CACHE_ENTRIES,
    entries: Array.from(cache.keys()),
  };
}
