/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'bun:test';
import {
  generateReviewMarkdown,
  mapViolationsToAnnotations,
  createOrUpdateCheckRun,
  upsertPrComment,
  COMMENT_TAG,
} from './github-reporter';
import type { RuleViolation } from '../engine/types';

describe('GitHub Review Comment Generator', () => {
  it('should format a success message when there are no violations', () => {
    const markdown = generateReviewMarkdown([]);
    expect(markdown).toContain('Status:** ✅ Passed');
    expect(markdown).toContain('All architectural guardrails passed successfully.');
    expect(markdown).toContain(COMMENT_TAG);
  });

  it('should format blockers, warnings, and info lists correctly', () => {
    const violations: RuleViolation[] = [
      {
        ruleId: 'blocker-rule',
        ruleName: 'Blocker Rule',
        severity: 'blocker',
        message: 'Must fix this',
        file: 'src/bad.ts',
      },
      {
        ruleId: 'warning-rule',
        ruleName: 'Warning Rule',
        severity: 'warning',
        message: 'Should check this',
        file: 'src/warn.ts',
      },
      {
        ruleId: 'info-rule',
        ruleName: 'Info Rule',
        severity: 'info',
        message: 'Just letting you know',
        file: 'src/info.ts',
      },
    ];

    const markdown = generateReviewMarkdown(violations);
    expect(markdown).toContain('Status:** ❌ Blocked');
    expect(markdown).toContain('#### ❌ Blockers');
    expect(markdown).toContain('**[Blocker Rule]** Must fix this (`src/bad.ts`)');
    expect(markdown).toContain('#### ⚠️ Warnings');
    expect(markdown).toContain('**[Warning Rule]** Should check this (`src/warn.ts`)');
    expect(markdown).toContain('#### ℹ️ Info');
    expect(markdown).toContain('**[Info Rule]** Just letting you know (`src/info.ts`)');
  });
});

describe('Check Run Annotations Mapper', () => {
  it('should map violations with files into GitHub check annotations', () => {
    const violations: RuleViolation[] = [
      {
        ruleId: 'r1',
        ruleName: 'Rule 1',
        severity: 'blocker',
        message: 'Error msg',
        file: 'src/error.ts',
      },
      {
        ruleId: 'r2',
        ruleName: 'Rule 2',
        severity: 'warning',
        message: 'Warning msg',
        file: 'src/warning.ts',
      },
    ];

    const annotations = mapViolationsToAnnotations(violations);
    expect(annotations).toHaveLength(2);

    expect(annotations[0].path).toBe('src/error.ts');
    expect(annotations[0].annotation_level).toBe('failure');
    expect(annotations[0].message).toBe('Error msg');

    expect(annotations[1].path).toBe('src/warning.ts');
    expect(annotations[1].annotation_level).toBe('warning');
    expect(annotations[1].message).toBe('Warning msg');
  });

  it('should skip mapping violations that do not specify a file', () => {
    const violations: RuleViolation[] = [
      {
        ruleId: 'metadata-rule',
        ruleName: 'PR title rule',
        severity: 'blocker',
        message: 'Missing task ID',
      },
    ];

    const annotations = mapViolationsToAnnotations(violations);
    expect(annotations).toHaveLength(0);
  });
});

describe('GitHub Check Run API Client', () => {
  it('should create a check run using POST', async () => {
    const originalFetch = global.fetch;

    global.fetch = (async (url: string, init: any) => {
      expect(url).toContain('/repos/owner/repo/check-runs');
      expect(init.method).toBe('POST');
      const body = JSON.parse(init.body);
      expect(body.status).toBe('in_progress');
      expect(body.name).toBe('Keel Architectural Guardrails');

      return {
        ok: true,
        json: async () => ({ id: 101 }),
      } as any;
    }) as any;

    try {
      const checkRunId = await createOrUpdateCheckRun({
        owner: 'owner',
        repo: 'repo',
        commitSha: 'sha123',
        token: 'token123',
        status: 'in_progress',
      });
      expect(checkRunId).toBe(101);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('should update a check run using PATCH', async () => {
    const originalFetch = global.fetch;

    global.fetch = (async (url: string, init: any) => {
      expect(url).toContain('/repos/owner/repo/check-runs/101');
      expect(init.method).toBe('PATCH');
      const body = JSON.parse(init.body);
      expect(body.status).toBe('completed');
      expect(body.conclusion).toBe('success');

      return {
        ok: true,
        json: async () => ({ id: 101 }),
      } as any;
    }) as any;

    try {
      const checkRunId = await createOrUpdateCheckRun({
        owner: 'owner',
        repo: 'repo',
        commitSha: 'sha123',
        token: 'token123',
        status: 'completed',
        conclusion: 'success',
        checkRunId: 101,
      });
      expect(checkRunId).toBe(101);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

describe('PR Comment Upsert Client', () => {
  it('should list comments and create a new comment if none exists', async () => {
    const originalFetch = global.fetch;
    let commentsChecked = false;
    let commentCreated = false;

    global.fetch = (async (url: string, init: any) => {
      if (url.includes('/comments?per_page=100')) {
        commentsChecked = true;
        return {
          ok: true,
          json: async () => [],
        } as any;
      }

      if (url.includes('/issues/42/comments')) {
        expect(init.method).toBe('POST');
        commentCreated = true;
        return { ok: true } as any;
      }

      return { ok: false } as any;
    }) as any;

    try {
      await upsertPrComment({
        owner: 'owner',
        repo: 'repo',
        prNumber: 42,
        token: 'token123',
        body: 'my test review body',
      });
      expect(commentsChecked).toBe(true);
      expect(commentCreated).toBe(true);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('should list comments and edit the comment if Keel comment exists', async () => {
    const originalFetch = global.fetch;
    let commentsChecked = false;
    let commentUpdated = false;

    global.fetch = (async (url: string, init: any) => {
      if (url.includes('/comments?per_page=100')) {
        commentsChecked = true;
        return {
          ok: true,
          json: async () => [
            { id: 999, body: `existing text\n${COMMENT_TAG}` },
            { id: 888, body: 'other comment' },
          ],
        } as any;
      }

      if (url.includes('/issues/comments/999')) {
        expect(init.method).toBe('PATCH');
        commentUpdated = true;
        return { ok: true } as any;
      }

      return { ok: false } as any;
    }) as any;

    try {
      await upsertPrComment({
        owner: 'owner',
        repo: 'repo',
        prNumber: 42,
        token: 'token123',
        body: 'my updated review body',
      });
      expect(commentsChecked).toBe(true);
      expect(commentUpdated).toBe(true);
    } finally {
      global.fetch = originalFetch;
    }
  });
});
