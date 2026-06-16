import { spawnSync } from 'node:child_process';

function runGitCommand(args: string[]): string {
  const result = spawnSync('git', args, { encoding: 'utf-8' });
  if (result.status !== 0) {
    throw new Error(`Git command failed: git ${args.join(' ')}\n${result.stderr}`);
  }
  return result.stdout.trim();
}

export interface GitCommitInfo {
  title: string;
  body: string;
}

export function getBranchName(): string {
  try {
    return runGitCommand(['rev-parse', '--abbrev-ref', 'HEAD']);
  } catch {
    return 'main';
  }
}

export function getLastCommit(): GitCommitInfo {
  try {
    const text = runGitCommand(['log', '-1', '--pretty=%B']);
    const lines = text.split('\n');
    const title = lines[0].trim();
    const body = lines.slice(1).join('\n').trim();
    return { title, body };
  } catch {
    return { title: 'Initial commit', body: '' };
  }
}

export function getChangedFiles(): string[] {
  const filesSet = new Set<string>();

  // 1. Get changes between main and HEAD
  try {
    // Try main branch comparison
    const mainDiff = runGitCommand(['diff', '--name-only', 'main...HEAD']);
    mainDiff.split('\n').forEach((f) => {
      const file = f.trim();
      if (file) filesSet.add(file);
    });
  } catch {
    try {
      // Fallback: Try comparing with parent commit
      const headDiff = runGitCommand(['diff', '--name-only', 'HEAD~1']);
      headDiff.split('\n').forEach((f) => {
        const file = f.trim();
        if (file) filesSet.add(file);
      });
    } catch {
      // If we are at root commit, ignore
    }
  }

  // 2. Get uncommitted unstaged changes
  try {
    const unstagedDiff = runGitCommand(['diff', '--name-only']);
    unstagedDiff.split('\n').forEach((f) => {
      const file = f.trim();
      if (file) filesSet.add(file);
    });
  } catch {
    // Ignore
  }

  // 3. Get uncommitted staged changes
  try {
    const stagedDiff = runGitCommand(['diff', '--cached', '--name-only']);
    stagedDiff.split('\n').forEach((f) => {
      const file = f.trim();
      if (file) filesSet.add(file);
    });
  } catch {
    // Ignore
  }

  // 4. Get untracked files
  try {
    const statusOutput = runGitCommand(['status', '--porcelain']);
    statusOutput.split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('??')) {
        const file = trimmed.slice(3).trim();
        if (file) filesSet.add(file);
      }
    });
  } catch {
    // Ignore
  }

  return Array.from(filesSet);
}
