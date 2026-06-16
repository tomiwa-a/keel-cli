/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'bun:test';
import { parsePullRequestWebhook } from './ingestion';
import { fetchPrChangedFiles } from './github-client';

describe('Webhook Ingestion Parser', () => {
  it('should parse a valid pull request payload successfully', () => {
    const mockPayload = {
      action: 'opened',
      pull_request: {
        number: 42,
        title: 'feat: add analytics (KEY-123)',
        body: 'Implements analytics tracking.',
        head: {
          ref: 'feat/analytics',
          sha: 'abcdef123456',
        },
      },
      repository: {
        name: 'keel-cli',
        owner: {
          login: 'tomiwa-a',
        },
      },
    };

    const parsed = parsePullRequestWebhook(mockPayload);
    expect(parsed).not.toBeNull();
    expect(parsed?.owner).toBe('tomiwa-a');
    expect(parsed?.repo).toBe('keel-cli');
    expect(parsed?.number).toBe(42);
    expect(parsed?.title).toBe('feat: add analytics (KEY-123)');
    expect(parsed?.body).toBe('Implements analytics tracking.');
    expect(parsed?.branchName).toBe('feat/analytics');
    expect(parsed?.commitSha).toBe('abcdef123456');
    expect(parsed?.action).toBe('opened');
  });

  it('should return null when parsing an invalid payload', () => {
    expect(parsePullRequestWebhook(null)).toBeNull();
    expect(parsePullRequestWebhook({})).toBeNull();
    expect(parsePullRequestWebhook({ pull_request: {} })).toBeNull();
  });
});

describe('GitHub Client Fetcher', () => {
  it('should fetch and extract files list using mock fetch', async () => {
    const originalFetch = global.fetch;

    global.fetch = (async (input: any, init: any) => {
      expect(input).toContain('/repos/tomiwa-a/keel-cli/pulls/42/files');
      expect(init.headers['Authorization']).toBe('token my-secret-token');
      return {
        ok: true,
        json: async () => [
          { filename: 'packages/cli/src/index.ts', status: 'modified' },
          { filename: 'packages/core/src/index.ts', status: 'modified' },
        ],
      } as any;
    }) as any;

    try {
      const files = await fetchPrChangedFiles('tomiwa-a', 'keel-cli', 42, 'my-secret-token');
      expect(files).toEqual(['packages/cli/src/index.ts', 'packages/core/src/index.ts']);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('should throw an error when GitHub API returns non-2xx', async () => {
    const originalFetch = global.fetch;

    global.fetch = (async () => {
      return {
        ok: false,
        status: 404,
        statusText: 'Not Found',
        text: async () => 'Repository not found',
      } as any;
    }) as any;

    try {
      await expect(fetchPrChangedFiles('owner', 'repo', 1)).rejects.toThrow(
        'Failed to fetch PR files from GitHub API: 404 Not Found',
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
