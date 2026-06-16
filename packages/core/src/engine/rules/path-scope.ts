import { isPathMatch } from '../matcher';
import type { PrMetadata, RuleViolation } from '../types';
import type { PathScopeRule } from '../../parser/types';
import { generateRuleId } from '../../compiler';

export function evaluatePathScope(rule: PathScopeRule, metadata: PrMetadata): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const { name, severity, whenTitleContains = [], allowed = [], message } = rule;

  // Check if the PR title matches any keyword trigger
  const titleMatches = whenTitleContains.some((keyword) => {
    const regex = new RegExp(keyword, 'i');
    return regex.test(metadata.title);
  });

  if (!titleMatches) {
    return [];
  }

  const defaultMsg = `File is not allowed to be modified for PRs in scope: ${whenTitleContains.join(', ')}`;
  const violationMsg = message || defaultMsg;

  // Verify all modified files match at least one allowed glob pattern
  for (const file of metadata.changedFiles) {
    if (!isPathMatch(file, allowed)) {
      violations.push({
        ruleId: generateRuleId(name),
        ruleName: name,
        severity,
        message: `${violationMsg} (Offending file: ${file})`,
        file,
      });
    }
  }

  return violations;
}
