/**
 * @file markdown.ts
 * @description Generates markdown documentation for API contracts with XSS sanitization
 */

import type { ComparisonResult, Endpoint, Mismatch, SourceLocation } from '../types/index.js';

/**
 * Check if severity matches error level (using string comparison)
 */
function isErrorSeverity(m: Mismatch): boolean {
  const sev = String(m.severity);
  return sev === 'error';
}

/**
 * Check if severity matches warning level (using string comparison)
 */
function isWarningSeverity(m: Mismatch): boolean {
  const sev = String(m.severity);
  return sev === 'warning';
}

/**
 * Check if severity matches info level (using string comparison)
 */
function isInfoSeverity(m: Mismatch): boolean {
  const sev = String(m.severity);
  return sev === 'info';
}

/**
 * Generates a markdown documentation report from comparison results
 */
export function generateMarkdownReport(result: ComparisonResult): string {
  const sections: string[] = [];

  sections.push('# API Contract Validation Report');
  sections.push('\nGenerated: ' + new Date().toISOString() + '\n');
  sections.push(generateCoverageSummary(result));

  if (result.mismatches.length > 0) {
    sections.push(generateMismatchesSummary(result.mismatches));
  }

  sections.push(generateEndpointList(result));
  return sections.join('\n');
}

function generateCoverageSummary(result: ComparisonResult): string {
  const backendPercent = (result.coverage.backendCovered * 100).toFixed(1);
  const frontendPercent = (result.coverage.frontendValid * 100).toFixed(1);

  return '## Coverage Summary\n\n' +
    '| Metric | Coverage | Status |\n' +
    '|--------|----------|--------|\n' +
    '| Backend Endpoints Used | ' + backendPercent + '% | ' + getCoverageStatus(result.coverage.backendCovered) + ' |\n' +
    '| Frontend Calls Valid | ' + frontendPercent + '% | ' + getCoverageStatus(result.coverage.frontendValid) + ' |\n\n';
}

function generateMismatchesSummary(mismatches: Mismatch[]): string {
  const errors = mismatches.filter(isErrorSeverity);
  const warnings = mismatches.filter(isWarningSeverity);
  const info = mismatches.filter(isInfoSeverity);

  const sections: string[] = [];
  sections.push('## Issues Summary\n');
  sections.push('| Severity | Count |');
  sections.push('|----------|-------|');
  sections.push('| 🔴 Errors | ' + errors.length + ' |');
  sections.push('| 🟡 Warnings | ' + warnings.length + ' |');
  sections.push('| 🔵 Info | ' + info.length + ' |');
  sections.push('');

  if (errors.length > 0) {
    sections.push('### 🔴 Errors\n');
    errors.forEach((m, i) => sections.push(formatMismatch(m, i + 1)));
  }

  if (warnings.length > 0) {
    sections.push('### 🟡 Warnings\n');
    warnings.forEach((m, i) => sections.push(formatMismatch(m, i + 1)));
  }

  if (info.length > 0) {
    sections.push('### 🔵 Info\n');
    info.forEach((m, i) => sections.push(formatMismatch(m, i + 1)));
  }

  return sections.join('\n');
}

function generateEndpointList(result: ComparisonResult): string {
  const sections: string[] = [];
  sections.push('## API Endpoints\n');

  const endpointMap = new Map<string, typeof result.matches[0]>();
  for (const match of result.matches) {
    const key = match.backend.method + ' ' + match.backend.path;
    endpointMap.set(key, match);
  }

  const sortedEndpoints = Array.from(endpointMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  for (const [, match] of sortedEndpoints) {
    sections.push(formatEndpoint(match.backend, match.isValid));
  }

  return sections.join('\n');
}

function formatMismatch(mismatch: Mismatch, index: number): string {
  const lines: string[] = [];

  lines.push('#### ' + index + '. ' + sanitize(mismatch.type) + '\n');
  lines.push('**Message:** ' + sanitize(mismatch.message) + '\n');

  if (mismatch.frontendEndpoint) {
    lines.push(
      '**Frontend:** `' + sanitize(mismatch.frontendEndpoint.method) + ' ' + sanitize(mismatch.frontendEndpoint.path) + '`'
    );
    const feSource = mismatch.frontendEndpoint.sourceLocation || mismatch.frontendEndpoint.source;
    if (feSource) {
      lines.push('- Source: `' + formatSourceLocation(feSource) + '`\n');
    }
  }

  if (mismatch.backendEndpoint) {
    lines.push(
      '**Backend:** `' + sanitize(mismatch.backendEndpoint.method) + ' ' + sanitize(mismatch.backendEndpoint.path) + '`'
    );
    const beSource = mismatch.backendEndpoint.sourceLocation || mismatch.backendEndpoint.source;
    if (beSource) {
      lines.push('- Source: `' + formatSourceLocation(beSource) + '`\n');
    }
  }

  if (mismatch.suggestion) {
    lines.push('**Suggestion:** ' + sanitize(mismatch.suggestion) + '\n');
  }

  if (mismatch.details) {
    lines.push('**Details:**');
    for (const [key, value] of Object.entries(mismatch.details)) {
      lines.push('- ' + sanitize(key) + ': `' + sanitize(String(value)) + '`');
    }
    lines.push('');
  }

  lines.push('---\n');
  return lines.join('\n');
}

function formatEndpoint(endpoint: Endpoint, isValid: boolean): string {
  const status = isValid ? '✅' : '⚠️';
  const lines: string[] = [];

  lines.push('### ' + status + ' `' + sanitize(endpoint.method) + ' ' + sanitize(endpoint.path) + '`\n');
  
  const source = endpoint.sourceLocation || endpoint.source;
  if (source) {
    lines.push('**Source:** `' + formatSourceLocation(source) + '`\n');
  }

  if (endpoint.request && endpoint.request.length > 0) {
    lines.push('**Request:**\n');
    lines.push('| Field | Type | Required |');
    lines.push('|-------|------|----------|');
    for (const field of endpoint.request) {
      lines.push('| `' + sanitize(field.name) + '` | ' + sanitize(String(field.type)) + ' | ' + (field.required ? '✓' : '') + ' |');
    }
    lines.push('');
  }

  if (endpoint.response && endpoint.response.length > 0) {
    lines.push('**Response:**\n');
    lines.push('| Field | Type | Required |');
    lines.push('|-------|------|----------|');
    for (const field of endpoint.response) {
      lines.push('| `' + sanitize(field.name) + '` | ' + sanitize(String(field.type)) + ' | ' + (field.required ? '✓' : '') + ' |');
    }
    lines.push('');
  }

  lines.push('---\n');
  return lines.join('\n');
}

function formatSourceLocation(source: SourceLocation): string {
  return sanitize(source.file) + ':' + source.line;
}

function sanitize(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getCoverageStatus(coverage: number): string {
  if (coverage >= 0.9) return '✅ Excellent';
  if (coverage >= 0.8) return '✅ Good';
  if (coverage >= 0.6) return '⚠️ Fair';
  return '❌ Poor';
}
