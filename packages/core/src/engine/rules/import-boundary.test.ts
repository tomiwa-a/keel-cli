import { describe, expect, it } from 'bun:test';
import { evaluateImportBoundary } from './import-boundary';
import type { ImportBoundaryRule } from '../../../src/parser/types';
import type { PrMetadata } from '../types';

describe('Checking Engine - import-boundary rule', () => {
  const rule: ImportBoundaryRule = {
    name: 'Frontend cannot import backend or database code',
    type: 'import-boundary',
    severity: 'blocker',
    lineStart: 1,
    from: ['src/frontend/**/*.ts', 'src/frontend/**/*.tsx'],
    forbidden: ['src/backend/**', 'src/database/**'],
    message: 'Violated boundary rule',
  };

  it('should pass when a matching file does not import forbidden modules', () => {
    const metadata: PrMetadata = {
      title: 'feat: add button',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/frontend/components/Button.tsx'],
    };

    const dependencyGraph = {
      'src/frontend/components/Button.tsx': [
        'src/frontend/utils/theme.ts',
        'node_modules/react/index.js',
      ],
    };

    const violations = evaluateImportBoundary(rule, metadata, dependencyGraph);
    expect(violations).toHaveLength(0);
  });

  it('should detect violation when a matching file imports a forbidden module', () => {
    const metadata: PrMetadata = {
      title: 'feat: leak db connection in UI',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/frontend/components/UserDashboard.tsx'],
    };

    const dependencyGraph = {
      'src/frontend/components/UserDashboard.tsx': [
        'src/frontend/utils/theme.ts',
        'src/database/client.ts',
      ],
    };

    const violations = evaluateImportBoundary(rule, metadata, dependencyGraph);
    expect(violations).toHaveLength(1);
    expect(violations[0].ruleId).toBe('frontend-cannot-import-backend-or-database-code');
    expect(violations[0].severity).toBe('blocker');
    expect(violations[0].file).toBe('src/frontend/components/UserDashboard.tsx');
    expect(violations[0].message).toContain('Violated boundary rule');
    expect(violations[0].message).toContain('src/database/client.ts');
  });

  it('should skip check when file does not match the from filter', () => {
    const metadata: PrMetadata = {
      title: 'feat: backend work',
      body: 'Some description',
      branchName: 'main',
      changedFiles: ['src/backend/server.ts'],
    };

    const dependencyGraph = {
      'src/backend/server.ts': ['src/database/client.ts'],
    };

    const violations = evaluateImportBoundary(rule, metadata, dependencyGraph);
    expect(violations).toHaveLength(0);
  });
});
