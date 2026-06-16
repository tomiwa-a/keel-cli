/* eslint-disable @typescript-eslint/no-explicit-any */
import { evaluatePathScope } from './rules/path-scope';
import { evaluatePrMetadata } from './rules/pr-metadata';
import { evaluateImportBoundary } from './rules/import-boundary';
import { evaluateRequiredFile } from './rules/required-file';
import { buildDependencyGraph } from '../parser/import-analyzer';
import type { PrMetadata, RuleViolation, CheckResult } from './types';
import type { Rule } from '../parser/types';

/**
 * Runs all active rules against the provided PR metadata context.
 * Collects and returns any violations.
 */
export async function checkPolicy(
  metadata: PrMetadata,
  rules: Rule[],
  workspaceRoot: string = process.cwd(),
): Promise<CheckResult> {
  const violations: RuleViolation[] = [];

  // Build the dependency graph for changed files
  const dependencyGraph = await buildDependencyGraph(metadata.changedFiles, workspaceRoot);

  for (const rule of rules) {
    switch (rule.type) {
      case 'path-scope':
        violations.push(...evaluatePathScope(rule as any, metadata));
        break;
      case 'pr-metadata':
        violations.push(...evaluatePrMetadata(rule as any, metadata));
        break;
      case 'import-boundary':
        violations.push(...evaluateImportBoundary(rule as any, metadata, dependencyGraph));
        break;
      case 'required-file':
        violations.push(...evaluateRequiredFile(rule as any, metadata));
        break;
      default:
        break;
    }
  }

  return { violations };
}
