import type { PrMetadata, RuleViolation } from '../types';
import type { PrMetadataRule } from '../../parser/types';
import { generateRuleId } from '../../compiler';

const TICKET_REGEXES = [
  /[A-Z]{2,}-\d+/i, // e.g. ABC-123 (Jira issue key style)
  /#\d+/, // e.g. #123 (GitHub issue identifier style)
];

export function evaluatePrMetadata(rule: PrMetadataRule, metadata: PrMetadata): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const { name, severity, require = [], message } = rule;

  for (const item of require) {
    if (item.toLowerCase() === 'task-id') {
      const hasTicketInTitle = TICKET_REGEXES.some((regex) => regex.test(metadata.title));
      const hasTicketInBody = TICKET_REGEXES.some((regex) => regex.test(metadata.body));

      if (!hasTicketInTitle && !hasTicketInBody) {
        const defaultMsg =
          'PR must reference a task or issue ID (e.g. KEY-123 or #123) in title or body.';
        violations.push({
          ruleId: generateRuleId(name),
          ruleName: name,
          severity,
          message: message || defaultMsg,
        });
      }
    }
  }

  return violations;
}
