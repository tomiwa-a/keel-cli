import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface KeelConfig {
  keelDir: string;
  policyPath: string;
  lockfilePath: string;
}

/**
 * Traverses upwards from the given directory to locate the .keel directory.
 */
export function findKeelDir(startDir: string = process.cwd()): string | null {
  let current = startDir;
  while (true) {
    const candidate = join(current, '.keel');
    if (existsSync(candidate)) {
      return candidate;
    }
    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  return null;
}

/**
 * Loads the paths for configuration files inside the .keel directory.
 */
export function getKeelConfig(startDir?: string): KeelConfig {
  const keelDir = findKeelDir(startDir);
  if (!keelDir) {
    throw new Error(
      'Could not find .keel directory. Run this command inside a Keel-initialized project.',
    );
  }

  return {
    keelDir,
    policyPath: join(keelDir, 'policy.md'),
    lockfilePath: join(keelDir, 'policy.lock.yaml'),
  };
}

/**
 * Reads policy.md file content.
 */
export async function readPolicyMarkdown(config: KeelConfig): Promise<string> {
  const file = Bun.file(config.policyPath);
  if (!(await file.exists())) {
    throw new Error(`Policy file not found at: ${config.policyPath}`);
  }
  return file.text();
}

/**
 * Reads policy.lock.yaml file content.
 */
export async function readPolicyLock(config: KeelConfig): Promise<string> {
  const file = Bun.file(config.lockfilePath);
  if (!(await file.exists())) {
    throw new Error(`Policy lockfile not found at: ${config.lockfilePath}`);
  }
  return file.text();
}
