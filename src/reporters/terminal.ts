/**
 * @file terminal.ts
 * @description Generates color-coded terminal reports for contract validation results
 */

import chalk from 'chalk';
import Table from 'cli-table3';
import type { ComparisonResult, Mismatch } from '../types/index.js';

type ChalkFunction = typeof chalk.red;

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
 * Generates a formatted terminal report from comparison results
 */
export function generateTerminalReport(result: ComparisonResult): string {
  const sections: string[] = [];

  sections.push(chalk.bold.blue('\n=== API Contract Validation Report ===\n'));
  sections.push(generateCoverageSummary(result));

  if (result.mismatches.length > 0) {
    const errors = result.mismatches.filter(isErrorSeverity);
    const warnings = result.mismatches.filter(isWarningSeverity);
    const info = result.mismatches.filter(isInfoSeverity);

    if (errors.length > 0) {
      sections.push(generateMismatchSection('ERRORS', errors, chalk.red));
    }

    if (warnings.length > 0) {
      sections.push(generateMismatchSection('WARNINGS', warnings, chalk.yellow));
    }

    if (info.length > 0) {
      sections.push(generateMismatchSection('INFO', info, chalk.cyan));
    }
  } else {
    sections.push(chalk.green.bold('✓ No contract mismatches found!\n'));
  }

  return sections.join('\n');
}

function generateCoverageSummary(result: ComparisonResult): string {
  const backendPercent = (result.coverage.backendCovered * 100).toFixed(1);
  const frontendPercent = (result.coverage.frontendValid * 100).toFixed(1);

  const backendColor = result.coverage.backendCovered >= 0.8 ? chalk.green : chalk.yellow;
  const frontendColor = result.coverage.frontendValid >= 0.8 ? chalk.green : chalk.yellow;

  const table = new Table({
    head: [chalk.bold('Metric'), chalk.bold('Coverage'), chalk.bold('Status')],
    style: { head: [], border: [] },
  });

  table.push(
    [
      'Backend Endpoints Used',
      backendColor(backendPercent + '%'),
      backendColor(getStatusIcon(result.coverage.backendCovered)),
    ],
    [
      'Frontend Calls Valid',
      frontendColor(frontendPercent + '%'),
      frontendColor(getStatusIcon(result.coverage.frontendValid)),
    ]
  );

  return chalk.bold('Coverage Summary:') + '\n' + table.toString() + '\n';
}

function generateMismatchSection(
  title: string,
  mismatches: Mismatch[],
  colorFn: ChalkFunction
): string {
  const sections: string[] = [];
  sections.push(colorFn.bold('\n' + title + ' (' + mismatches.length + '):'));
  sections.push(colorFn('─'.repeat(60)));

  for (let i = 0; i < mismatches.length; i++) {
    sections.push(formatMismatch(mismatches[i], i + 1, colorFn));
  }

  return sections.join('\n');
}

function formatMismatch(
  mismatch: Mismatch,
  index: number,
  colorFn: ChalkFunction
): string {
  const lines: string[] = [];

  lines.push('\n' + colorFn.bold(index + '. ' + mismatch.type));

  if (mismatch.frontendEndpoint) {
    lines.push(
      '   ' + chalk.dim('Frontend:') + ' ' + mismatch.frontendEndpoint.method + ' ' + mismatch.frontendEndpoint.path
    );
  }
  if (mismatch.backendEndpoint) {
    lines.push(
      '   ' + chalk.dim('Backend:') + ' ' + mismatch.backendEndpoint.method + ' ' + mismatch.backendEndpoint.path
    );
  }

  lines.push('   ' + colorFn('→') + ' ' + mismatch.message);

  if (mismatch.suggestion) {
    lines.push('   ' + chalk.dim('💡 Suggestion:') + ' ' + mismatch.suggestion);
  }

  if (mismatch.details) {
    const details = Object.entries(mismatch.details)
      .map(([key, value]) => key + ': ' + value)
      .join(', ');
    lines.push('   ' + chalk.dim('Details:') + ' ' + details);
  }

  return lines.join('\n');
}

function getStatusIcon(coverage: number): string {
  if (coverage >= 0.9) return '✓ Excellent';
  if (coverage >= 0.8) return '✓ Good';
  if (coverage >= 0.6) return '⚠ Fair';
  return '✗ Poor';
}
