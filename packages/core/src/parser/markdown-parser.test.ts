/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'bun:test';
import { parsePolicy } from './index';

describe('Markdown Policy Parser & Validator', () => {
  it('should parse a fully valid policy successfully with no diagnostics', () => {
    const validMarkdown = `
# Keel Policy

## Rule: Frontend cannot import database code
Type: import-boundary
Severity: blocker

From:
- src/app/**
- src/components/**

Forbidden:
- src/server/db/**

Message:
Frontend code should call API routes or server actions instead of importing database code directly.

## Rule: React components use PascalCase
Type: naming
Severity: warning

Files:
- src/components/**/*.tsx

Convention:
- PascalCase
    `;

    const { rules, diagnostics } = parsePolicy(validMarkdown);

    expect(diagnostics).toHaveLength(0);
    expect(rules).toHaveLength(2);

    const rule1 = rules[0] as any;
    expect(rule1.name).toBe('Frontend cannot import database code');
    expect(rule1.type).toBe('import-boundary');
    expect(rule1.severity).toBe('blocker');
    expect(rule1.from).toEqual(['src/app/**', 'src/components/**']);
    expect(rule1.forbidden).toEqual(['src/server/db/**']);
    expect(rule1.message).toBe(
      'Frontend code should call API routes or server actions instead of importing database code directly.',
    );

    const rule2 = rules[1] as any;
    expect(rule2.name).toBe('React components use PascalCase');
    expect(rule2.type).toBe('naming');
    expect(rule2.severity).toBe('warning');
    expect(rule2.files).toEqual(['src/components/**/*.tsx']);
    expect(rule2.convention).toBe('PascalCase');
  });

  it('should identify missing required fields and produce diagnostics with correct line numbers', () => {
    const invalidMarkdown = `
# Keel Policy

## Rule: Invalid Import Rule
Type: import-boundary
Severity: blocker

From:
- src/app/**

Message:
This rule is missing the Forbidden field.
    `;

    const { rules, diagnostics } = parsePolicy(invalidMarkdown);

    expect(rules).toHaveLength(0); // Fails validation, so it's not in the output array
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('requires a non-empty "Forbidden" path list');
    expect(diagnostics[0].line).toBe(4); // Line where the H2 heading started
    expect(diagnostics[0].severity).toBe('error');
  });

  it('should validate invalid severities and types', () => {
    const invalidMarkdown = `
## Rule: Bad Type
Type: unknown-type
Severity: blocker

## Rule: Bad Severity
Type: naming
Severity: critical
    `;

    const { rules, diagnostics } = parsePolicy(invalidMarkdown);

    expect(rules).toHaveLength(0);
    expect(diagnostics).toHaveLength(2);

    expect(diagnostics[0].message).toContain('invalid Type: "unknown-type"');
    expect(diagnostics[1].message).toContain('invalid Severity: "critical"');
  });

  it('should extract required-file rules correctly', () => {
    const requiredMarkdown = `
## Rule: New services require tests
Type: required-file
Severity: warning

When changed:
- src/server/**/*.service.ts

Require one of:
- "*.test.ts"
- "*.spec.ts"
    `;

    const { rules, diagnostics } = parsePolicy(requiredMarkdown);

    expect(diagnostics).toHaveLength(0);
    expect(rules).toHaveLength(1);

    const rule = rules[0] as any;
    expect(rule.type).toBe('required-file');
    expect(rule.whenChanged).toEqual(['src/server/**/*.service.ts']);
    expect(rule.requireOneOf).toEqual(['*.test.ts', '*.spec.ts']);
  });
});
