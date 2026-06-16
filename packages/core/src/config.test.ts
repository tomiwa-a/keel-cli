import { describe, expect, it, beforeAll, afterAll } from 'bun:test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findKeelDir, getKeelConfig } from './config';

describe('Config Loader', () => {
  const sandboxDir = join(import.meta.dir, 'sandbox');

  beforeAll(() => {
    // Create a mock directory structure
    mkdirSync(sandboxDir, { recursive: true });
    mkdirSync(join(sandboxDir, 'nested/folder'), { recursive: true });
    mkdirSync(join(sandboxDir, '.keel'), { recursive: true });
    writeFileSync(join(sandboxDir, '.keel/policy.md'), '## Rule: Test Policy');
    writeFileSync(join(sandboxDir, '.keel/policy.lock.yaml'), 'rules: []');
  });

  afterAll(() => {
    // Clean up sandbox
    rmSync(sandboxDir, { recursive: true, force: true });
  });

  it('should find the .keel directory from the root sandbox', () => {
    const keelDir = findKeelDir(sandboxDir);
    expect(keelDir).not.toBeNull();
    expect(keelDir).toContain('.keel');
  });

  it('should find the .keel directory when called from nested subdirectories', () => {
    const nestedDir = join(sandboxDir, 'nested/folder');
    const keelDir = findKeelDir(nestedDir);
    expect(keelDir).not.toBeNull();
    expect(keelDir).toContain('.keel');
  });

  it('should return null when .keel directory does not exist in ancestors', () => {
    // Starting outside sandbox in some non-existent path
    const outsideDir = '/Users/nonexistent_user/project';
    // This will hit the root and stop, returning null since .keel does not exist there
    const keelDir = findKeelDir(outsideDir);
    expect(keelDir).toBeNull();
  });

  it('should resolve policy.md and policy.lock.yaml paths correctly', () => {
    const config = getKeelConfig(sandboxDir);
    expect(config.keelDir).toBe(join(sandboxDir, '.keel'));
    expect(config.policyPath).toBe(join(sandboxDir, '.keel/policy.md'));
    expect(config.lockfilePath).toBe(join(sandboxDir, '.keel/policy.lock.yaml'));
  });
});
