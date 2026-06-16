/* eslint-disable @typescript-eslint/no-explicit-any */
import { evaluatePathScope } from './rules/path-scope';
import { evaluatePrMetadata } from './rules/pr-metadata';
import type { PrMetadata, RuleViolation, CheckResult } from './types';
import type { Rule } from '../parser/types';

/**
 * Runs all active rules against the provided PR metadata context.
 * Collects and returns any violations.
 */
export function checkPolicy(metadata: PrMetadata, rules: Rule[]): CheckResult {
  const violations: RuleViolation[] = [];

  for (const rule of rules) {
    switch (rule.type) {
      case 'path-scope':
        violations.push(...evaluatePathScope(rule as any, metadata));
        break;
      case 'pr-metadata':
        violations.push(...evaluatePrMetadata(rule as any, metadata));
        break;
      default:
        // Other rules (import-boundary, naming, required-file)
        // are skipped in Phase 4 as they are evaluated in subsequent phases.
        break;
    }
  }

  return { violations };
}
