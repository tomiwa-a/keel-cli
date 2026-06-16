/* eslint-disable @typescript-eslint/no-explicit-any */
import { isPathMatch } from '../matcher';
import type { PrMetadata, RuleViolation } from '../types';
import type { ImportBoundaryRule } from '../../parser/types';
import { generateRuleId } from '../../compiler';

export function evaluateImportBoundary(
  rule: ImportBoundaryRule,
  metadata: PrMetadata,
  dependencyGraph: Record<string, string[]>,
): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const { name, severity, from = [], forbidden = [], message } = rule;

  const defaultMsg = 'Forbidden import detected.';
  const violationMsg = message || defaultMsg;

  // Scan files in the dependency graph
  for (const [filePath, dependencies] of Object.entries(dependencyGraph)) {
    // Check if the modified file matches the "from" scope
    if (isPathMatch(filePath, from)) {
      for (const dep of dependencies) {
        // Check if any of its imports fall in the "forbidden" list
        if (isPathMatch(dep, forbidden)) {
          violations.push({
            ruleId: generateRuleId(name),
            ruleName: name,
            severity,
            message: `${violationMsg} (File ${filePath} imports forbidden target: ${dep})`,
            file: filePath,
          });
        }
      }
    }
  }

  return violations;
}
