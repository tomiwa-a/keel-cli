import { dirname, basename, join } from 'node:path';
import { isPathMatch } from '../matcher';
import type { PrMetadata, RuleViolation } from '../types';
import type { RequiredFileRule } from '../../parser/types';
import { generateRuleId } from '../../compiler';

export function evaluateRequiredFile(
  rule: RequiredFileRule,
  metadata: PrMetadata,
): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const { name, severity, whenChanged = [], requireOneOf = [], message } = rule;

  const defaultMsg = 'Required companion file is missing.';
  const violationMsg = message || defaultMsg;

  for (const file of metadata.changedFiles) {
    if (isPathMatch(file, whenChanged)) {
      const fileDir = dirname(file);
      const fileBase = basename(file);

      // Extract prefix before first extension dot (e.g., "auth" from "auth.service.ts")
      const suffixMatch = fileBase.match(/^([^.]+)/);
      const basePrefix = suffixMatch ? suffixMatch[1] : fileBase;

      // Map wildcard patterns to relative paths in the same directory
      const candidatePaths = requireOneOf.map((pattern) => {
        const resolvedName = pattern.replace('*', basePrefix);
        return join(fileDir, resolvedName);
      });

      // Check if at least one candidate path is in the changed files list
      const hasCompanion = candidatePaths.some((candidate) =>
        metadata.changedFiles.includes(candidate),
      );

      if (!hasCompanion) {
        violations.push({
          ruleId: generateRuleId(name),
          ruleName: name,
          severity,
          message: `${violationMsg} (Modified file: ${file}, expected one of: ${candidatePaths.join(', ')})`,
          file,
        });
      }
    }
  }

  return violations;
}
