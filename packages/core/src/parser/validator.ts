/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Rule, RuleType, Severity, ParseResult } from './types';

const VALID_RULE_TYPES: RuleType[] = [
  'import-boundary',
  'path-scope',
  'naming',
  'required-file',
  'pr-metadata',
];
const VALID_SEVERITIES: Severity[] = ['blocker', 'warning', 'info'];

export function validateRules(parseResult: ParseResult): ParseResult {
  const { rules, diagnostics } = parseResult;
  const validatedRules: Rule[] = [];

  for (const rule of rules) {
    let isValid = true;
    const ruleLine = rule.lineStart;

    // 1. Validate Rule Name
    if (!rule.name) {
      diagnostics.push({
        message: 'Rule must have a non-empty name.',
        line: ruleLine,
        column: 1,
        severity: 'error',
      });
      isValid = false;
    }

    // 2. Validate Type
    if (!rule.type) {
      diagnostics.push({
        message: `Rule "${rule.name}" is missing a "Type" configuration.`,
        line: ruleLine,
        column: 1,
        severity: 'error',
      });
      isValid = false;
    } else if (!VALID_RULE_TYPES.includes(rule.type)) {
      diagnostics.push({
        message: `Rule "${rule.name}" has an invalid Type: "${rule.type}". Valid types are: ${VALID_RULE_TYPES.join(', ')}.`,
        line: ruleLine,
        column: 1,
        severity: 'error',
      });
      isValid = false;
    }

    // 3. Validate Severity
    if (!rule.severity) {
      diagnostics.push({
        message: `Rule "${rule.name}" is missing a "Severity" configuration.`,
        line: ruleLine,
        column: 1,
        severity: 'error',
      });
      isValid = false;
    } else if (!VALID_SEVERITIES.includes(rule.severity)) {
      diagnostics.push({
        message: `Rule "${rule.name}" has an invalid Severity: "${rule.severity}". Valid options are: ${VALID_SEVERITIES.join(', ')}.`,
        line: ruleLine,
        column: 1,
        severity: 'error',
      });
      isValid = false;
    }

    // 4. Rule-Type Specific Validations
    if (isValid) {
      switch (rule.type) {
        case 'import-boundary': {
          const r = rule as any;
          if (!r.from || !Array.isArray(r.from) || r.from.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "import-boundary" requires a non-empty "From" path list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          if (!r.forbidden || !Array.isArray(r.forbidden) || r.forbidden.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "import-boundary" requires a non-empty "Forbidden" path list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          break;
        }

        case 'path-scope': {
          const r = rule as any;
          if (
            !r.whenTitleContains ||
            !Array.isArray(r.whenTitleContains) ||
            r.whenTitleContains.length === 0
          ) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "path-scope" requires a non-empty "When PR title contains" list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          if (!r.allowed || !Array.isArray(r.allowed) || r.allowed.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "path-scope" requires a non-empty "Allowed" path list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          break;
        }

        case 'naming': {
          const r = rule as any;
          if (!r.files || !Array.isArray(r.files) || r.files.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "naming" requires a non-empty "Files" path list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          if (
            !r.convention ||
            (typeof r.convention !== 'string' && !Array.isArray(r.convention)) ||
            r.convention.length === 0
          ) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "naming" requires a non-empty "Convention" parameter.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          break;
        }

        case 'required-file': {
          const r = rule as any;
          if (!r.whenChanged || !Array.isArray(r.whenChanged) || r.whenChanged.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "required-file" requires a non-empty "When changed" path list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          if (!r.requireOneOf || !Array.isArray(r.requireOneOf) || r.requireOneOf.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "required-file" requires a non-empty "Require one of" path list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          break;
        }

        case 'pr-metadata': {
          const r = rule as any;
          if (!r.require || !Array.isArray(r.require) || r.require.length === 0) {
            diagnostics.push({
              message: `Rule "${rule.name}" of type "pr-metadata" requires a non-empty "Require" list.`,
              line: ruleLine,
              column: 1,
              severity: 'error',
            });
            isValid = false;
          }
          break;
        }

        default:
          break;
      }
    }

    if (isValid) {
      validatedRules.push(rule);
    }
  }

  return {
    rules: validatedRules,
    diagnostics,
  };
}
