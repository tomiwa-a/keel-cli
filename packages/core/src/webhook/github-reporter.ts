/* eslint-disable @typescript-eslint/no-explicit-any */
import type { RuleViolation } from '../engine/types';

export const COMMENT_TAG = '<!-- keel-pr-check-comment -->';

export interface GitHubAnnotation {
  path: string;
  start_line: number;
  end_line: number;
  annotation_level: 'failure' | 'warning' | 'notice';
  message: string;
  title: string;
}

/**
 * Formats a list of rule violations into a clean and structured Markdown report.
 */
export function generateReviewMarkdown(violations: RuleViolation[]): string {
  const blockers = violations.filter((v) => v.severity === 'blocker');
  const warnings = violations.filter((v) => v.severity === 'warning');
  const infos = violations.filter((v) => v.severity === 'info');

  let statusEmoji = '✅';
  let statusText = 'Passed';

  if (blockers.length > 0) {
    statusEmoji = '❌';
    statusText = 'Blocked';
  } else if (warnings.length > 0) {
    statusEmoji = '⚠️';
    statusText = 'Warnings Detected';
  }

  let body = `### Keel Architectural Guardrail Review\n\n`;
  body += `**Status:** ${statusEmoji} ${statusText}\n\n`;

  if (violations.length === 0) {
    body += `All architectural guardrails passed successfully. No violations detected.\n\n`;
  } else {
    body += `Keel evaluated your PR and found the following results:\n\n`;

    if (blockers.length > 0) {
      body += `#### ❌ Blockers\n`;
      for (const b of blockers) {
        const fileStr = b.file ? ` (\`${b.file}\`)` : '';
        body += `- **[${b.ruleName}]** ${b.message}${fileStr}\n`;
      }
      body += `\n`;
    }

    if (warnings.length > 0) {
      body += `#### ⚠️ Warnings\n`;
      for (const w of warnings) {
        const fileStr = w.file ? ` (\`${w.file}\`)` : '';
        body += `- **[${w.ruleName}]** ${w.message}${fileStr}\n`;
      }
      body += `\n`;
    }

    if (infos.length > 0) {
      body += `#### ℹ️ Info\n`;
      for (const i of infos) {
        const fileStr = i.file ? ` (\`${i.file}\`)` : '';
        body += `- **[${i.ruleName}]** ${i.message}${fileStr}\n`;
      }
      body += `\n`;
    }
  }

  body += `\n${COMMENT_TAG}\n`;
  return body;
}

/**
 * Maps standard RuleViolations to GitHub's check run annotation format.
 */
export function mapViolationsToAnnotations(violations: RuleViolation[]): GitHubAnnotation[] {
  return violations
    .filter((v) => v.file)
    .map((v) => {
      let level: 'failure' | 'warning' | 'notice' = 'notice';
      if (v.severity === 'blocker') {
        level = 'failure';
      } else if (v.severity === 'warning') {
        level = 'warning';
      }

      return {
        path: v.file!,
        start_line: 1,
        end_line: 1,
        annotation_level: level,
        message: v.message,
        title: v.ruleName,
      };
    });
}

/**
 * Creates or updates a GitHub check run status.
 */
export async function createOrUpdateCheckRun(options: {
  owner: string;
  repo: string;
  commitSha: string;
  token?: string;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion?:
    | 'success'
    | 'failure'
    | 'neutral'
    | 'action_required'
    | 'cancelled'
    | 'timed_out'
    | 'skipped';
  violations?: RuleViolation[];
  checkRunId?: number;
  apiBaseUrl?: string;
}): Promise<number> {
  const {
    owner,
    repo,
    commitSha,
    token,
    status,
    conclusion,
    violations = [],
    checkRunId,
    apiBaseUrl = 'https://api.github.com',
  } = options;

  const url = checkRunId
    ? `${apiBaseUrl}/repos/${owner}/${repo}/check-runs/${checkRunId}`
    : `${apiBaseUrl}/repos/${owner}/${repo}/check-runs`;

  const method = checkRunId ? 'PATCH' : 'POST';

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Keel-App',
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `token ${token}`;
  }

  const payload: Record<string, any> = {
    name: 'Keel Architectural Guardrails',
    head_sha: commitSha,
    status,
  };

  if (status === 'completed' && conclusion) {
    payload.conclusion = conclusion;
    payload.completed_at = new Date().toISOString();
  }

  const annotations = mapViolationsToAnnotations(violations);
  const blockersCount = violations.filter((v) => v.severity === 'blocker').length;
  const warningsCount = violations.filter((v) => v.severity === 'warning').length;

  let title = 'Architectural Guardrails Passed';
  if (blockersCount > 0) {
    title = `${blockersCount} Blockers Detected`;
  } else if (warningsCount > 0) {
    title = `${warningsCount} Warnings Detected`;
  }

  payload.output = {
    title,
    summary: generateReviewMarkdown(violations),
    annotations: annotations.slice(0, 50),
  };

  const response = await fetch(url, {
    method,
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `Failed to ${method} check run: ${response.status} ${response.statusText}. ${errorText}`,
    );
  }

  const resData = (await response.json()) as any;
  return resData.id;
}

/**
 * Creates a new PR review comment or edits an existing comment if one already exists.
 */
export async function upsertPrComment(options: {
  owner: string;
  repo: string;
  prNumber: number;
  token?: string;
  body: string;
  apiBaseUrl?: string;
}): Promise<void> {
  const { owner, repo, prNumber, token, body, apiBaseUrl = 'https://api.github.com' } = options;

  const listUrl = `${apiBaseUrl}/repos/${owner}/${repo}/issues/${prNumber}/comments?per_page=100`;

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Keel-App',
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `token ${token}`;
  }

  const listResponse = await fetch(listUrl, { headers });
  if (!listResponse.ok) {
    const errorText = await listResponse.text().catch(() => '');
    throw new Error(
      `Failed to list PR comments: ${listResponse.status} ${listResponse.statusText}. ${errorText}`,
    );
  }

  const comments = (await listResponse.json()) as any[];
  const existingComment = comments.find((c) => c.body && c.body.includes(COMMENT_TAG));

  let url = `${apiBaseUrl}/repos/${owner}/${repo}/issues/${prNumber}/comments`;
  let method = 'POST';

  if (existingComment) {
    url = `${apiBaseUrl}/repos/${owner}/${repo}/issues/comments/${existingComment.id}`;
    method = 'PATCH';
  }

  const postResponse = await fetch(url, {
    method,
    headers,
    body: JSON.stringify({ body }),
  });

  if (!postResponse.ok) {
    const errorText = await postResponse.text().catch(() => '');
    throw new Error(
      `Failed to ${method} PR comment: ${postResponse.status} ${postResponse.statusText}. ${errorText}`,
    );
  }
}
