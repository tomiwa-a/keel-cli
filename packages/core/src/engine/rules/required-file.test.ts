import { describe, expect, it } from 'bun:test';
import { evaluateRequiredFile } from './required-file';
import type { RequiredFileRule } from '../../../src/parser/types';
import type { PrMetadata } from '../types';

describe('Checking Engine - required-file rule', () => {
  const rule: RequiredFileRule = {
    name: 'Service changes require unit tests',
    type: 'required-file',
    severity: 'warning',
    lineStart: 1,
    whenChanged: ['src/**/*.service.ts'],
    requireOneOf: ['*.test.ts', '*.spec.ts'],
    message: 'Missing unit test companion file',
  };

  it('should pass when matching file has a companion test file in changed files list', () => {
    const metadata: PrMetadata = {
      title: 'feat: add user service',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/services/user.service.ts', 'src/services/user.test.ts'],
    };

    const violations = evaluateRequiredFile(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should pass when matching file has alternative companion spec file in changed files list', () => {
    const metadata: PrMetadata = {
      title: 'feat: add user service',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/services/user.service.ts', 'src/services/user.spec.ts'],
    };

    const violations = evaluateRequiredFile(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should detect violation when matching file has no companion in changed files list', () => {
    const metadata: PrMetadata = {
      title: 'feat: add user service without tests',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/services/user.service.ts', 'src/services/another.test.ts'],
    };

    const violations = evaluateRequiredFile(rule, metadata);
    expect(violations).toHaveLength(1);
    expect(violations[0].ruleId).toBe('service-changes-require-unit-tests');
    expect(violations[0].severity).toBe('warning');
    expect(violations[0].file).toBe('src/services/user.service.ts');
    expect(violations[0].message).toContain('Missing unit test companion file');
    expect(violations[0].message).toContain('user.test.ts');
    expect(violations[0].message).toContain('user.spec.ts');
  });

  it('should skip check when changed files do not match the whenChanged filter', () => {
    const metadata: PrMetadata = {
      title: 'feat: add utils',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/utils/format.ts'],
    };

    const violations = evaluateRequiredFile(rule, metadata);
    expect(violations).toHaveLength(0);
  });
});
