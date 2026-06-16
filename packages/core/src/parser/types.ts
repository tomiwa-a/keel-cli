export type RuleType =
  | 'import-boundary'
  | 'path-scope'
  | 'naming'
  | 'required-file'
  | 'pr-metadata';
export type Severity = 'blocker' | 'warning' | 'info';

export interface BaseRule {
  name: string;
  type: RuleType;
  severity: Severity;
  message?: string;
  lineStart: number;
}

export interface ImportBoundaryRule extends BaseRule {
  type: 'import-boundary';
  from: string[];
  forbidden: string[];
}

export interface PathScopeRule extends BaseRule {
  type: 'path-scope';
  whenTitleContains?: string[];
  allowed?: string[];
}

export interface NamingRule extends BaseRule {
  type: 'naming';
  files: string[];
  convention: string;
}

export interface RequiredFileRule extends BaseRule {
  type: 'required-file';
  whenChanged: string[];
  requireOneOf: string[];
}

export interface PrMetadataRule extends BaseRule {
  type: 'pr-metadata';
  require: string[];
}

export type Rule =
  | ImportBoundaryRule
  | PathScopeRule
  | NamingRule
  | RequiredFileRule
  | PrMetadataRule;

export interface Diagnostic {
  message: string;
  line: number;
  column: number;
  severity: 'error' | 'warning';
}

export interface ParseResult {
  rules: Rule[];
  diagnostics: Diagnostic[];
}
