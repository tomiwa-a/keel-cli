export interface PrMetadata {
  title: string;
  body: string;
  branchName: string;
  changedFiles: string[];
}

export interface RuleViolation {
  ruleId: string;
  ruleName: string;
  severity: 'blocker' | 'warning' | 'info';
  message: string;
  file?: string;
}

export interface CheckResult {
  violations: RuleViolation[];
}
