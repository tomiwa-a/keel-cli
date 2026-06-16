/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'bun:test';
import { isPathMatch } from './matcher';
import { evaluatePathScope } from './rules/path-scope';
import { evaluatePrMetadata } from './rules/pr-metadata';
import { checkPolicy } from './orchestrator';
import type { PrMetadata } from './types';
import type { Rule } from '../parser/types';

describe('Checking Engine - Glob Matcher', () => {
  it('should match file paths against patterns correctly', () => {
    const patterns = ['src/features/billing/**', 'src/server/billing/**'];
    expect(isPathMatch('src/features/billing/paystack-provider.ts', patterns)).toBe(true);
    expect(isPathMatch('src/server/billing/invoice-generator.ts', patterns)).toBe(true);
    expect(isPathMatch('src/server/auth/session.ts', patterns)).toBe(false);
  });
});

describe('Checking Engine - path-scope rule', () => {
  const rule: any = {
    name: 'Billing changes stay in billing module',
    type: 'path-scope',
    severity: 'warning',
    whenTitleContains: ['billing', 'payment'],
    allowed: ['src/features/billing/**', 'src/server/billing/**'],
  };

  it('should skip evaluation if PR title does not match keyword triggers', () => {
    const metadata: PrMetadata = {
      title: 'feat: add user profile picture',
      body: 'Allow users to upload avatars.',
      branchName: 'user-avatars',
      changedFiles: ['src/components/UserAvatar.tsx', 'src/server/auth/session.ts'],
    };

    const violations = evaluatePathScope(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should pass if all modified files are within allowed glob paths', () => {
    const metadata: PrMetadata = {
      title: 'feat: billing integration with stripe',
      body: 'Stripe webhook implementation.',
      branchName: 'stripe-billing',
      changedFiles: ['src/features/billing/stripe.ts', 'src/server/billing/webhook.ts'],
    };

    const violations = evaluatePathScope(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should return violations for files falling outside the allowed paths', () => {
    const metadata: PrMetadata = {
      title: 'feat: billing checkout process',
      body: 'Adding checkout page and updating session store.',
      branchName: 'checkout-process',
      changedFiles: [
        'src/features/billing/checkout.tsx',
        'src/server/auth/session.ts', // Offending file (outside billing scope)
      ],
    };

    const violations = evaluatePathScope(rule, metadata);
    expect(violations).toHaveLength(1);
    expect(violations[0].ruleId).toBe('billing-changes-stay-in-billing-module');
    expect(violations[0].severity).toBe('warning');
    expect(violations[0].file).toBe('src/server/auth/session.ts');
  });
});

describe('Checking Engine - pr-metadata rule', () => {
  const rule: any = {
    name: 'PR must reference a task',
    type: 'pr-metadata',
    severity: 'blocker',
    require: ['task-id'],
  };

  it('should pass if task/issue key is present in PR title', () => {
    const metadata: PrMetadata = {
      title: 'feat: billing checkout process (KEY-123)',
      body: 'Implement paystack.',
      branchName: 'billing-paystack',
      changedFiles: [],
    };

    const violations = evaluatePrMetadata(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should pass if GitHub issue reference is present in title', () => {
    const metadata: PrMetadata = {
      title: 'fix: resolve auth crash #456',
      body: 'Check session status.',
      branchName: 'fix-auth',
      changedFiles: [],
    };

    const violations = evaluatePrMetadata(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should pass if issue key is only present in PR body', () => {
    const metadata: PrMetadata = {
      title: 'feat: add analytics reporting',
      body: 'Tracking user conversion rates. Resolves KEY-789.',
      branchName: 'analytics-reporting',
      changedFiles: [],
    };

    const violations = evaluatePrMetadata(rule, metadata);
    expect(violations).toHaveLength(0);
  });

  it('should fail and return violation if no issue key is referenced in title or body', () => {
    const metadata: PrMetadata = {
      title: 'feat: implement landing page layout',
      body: 'A beautiful homepage dashboard design.',
      branchName: 'landing-page',
      changedFiles: [],
    };

    const violations = evaluatePrMetadata(rule, metadata);
    expect(violations).toHaveLength(1);
    expect(violations[0].ruleId).toBe('pr-must-reference-a-task');
    expect(violations[0].severity).toBe('blocker');
  });
});

describe('Checking Engine - Orchestrator', () => {
  it('should evaluate multiple active rules and aggregate all violations', async () => {
    const rules: Rule[] = [
      {
        name: 'PR must reference a task',
        type: 'pr-metadata',
        severity: 'blocker',
        lineStart: 1,
        require: ['task-id'],
      } as any,
      {
        name: 'Billing changes stay in billing module',
        type: 'path-scope',
        severity: 'warning',
        lineStart: 10,
        whenTitleContains: ['billing'],
        allowed: ['src/features/billing/**'],
      } as any,
    ];

    const metadata: PrMetadata = {
      title: 'feat: billing integration', // Matches billing path-scope trigger, missing ticket ID
      body: 'Checkout form styling update.',
      branchName: 'billing-styling',
      changedFiles: [
        'src/features/billing/form.tsx',
        'src/server/auth/session.ts', // Offending file
      ],
    };

    const { violations } = await checkPolicy(metadata, rules);
    expect(violations).toHaveLength(2);

    // One blocker for missing task-id, one warning for unauthorized file change
    const blocker = violations.find((v) => v.severity === 'blocker');
    const warning = violations.find((v) => v.severity === 'warning');

    expect(blocker).toBeDefined();
    expect(blocker?.ruleId).toBe('pr-must-reference-a-task');

    expect(warning).toBeDefined();
    expect(warning?.ruleId).toBe('billing-changes-stay-in-billing-module');
    expect(warning?.file).toBe('src/server/auth/session.ts');
  });
});
