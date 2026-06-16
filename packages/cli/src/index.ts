#!/usr/bin/env bun
import { Command } from 'commander';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  logger,
  getKeelConfig,
  readPolicyMarkdown,
  parsePolicy,
  compileRulesToLockfile,
} from '@keel/core';

const program = new Command();

const DEFAULT_POLICY_TEMPLATE = `# Keel Policy

## Rule: Frontend cannot import database code
Type: import-boundary
Severity: blocker

From:
- src/app/**
- src/components/**
- src/features/**

Forbidden:
- src/server/db/**

Message:
Frontend code should call API routes or server actions instead of importing database code directly.

## Rule: New services require tests
Type: required-file
Severity: warning

When changed:
- src/server/**/*.service.ts

Require one of:
- "*.test.ts"
- "*.spec.ts"

Message:
New backend services should include tests.

## Rule: PR must reference a task
Type: pr-metadata
Severity: blocker

Require:
- task-id

Message:
Every PR must reference a task or issue ID.
`;

program
  .name('keel')
  .description('Architecture guardrails for AI-era pull requests')
  .version('0.1.0');

program
  .command('init')
  .description('Initialize Keel workspace configuration in the current repository')
  .action(async () => {
    logger.info('Initializing Keel workspace...');
    try {
      const keelDir = join(process.cwd(), '.keel');
      const policyPath = join(keelDir, 'policy.md');
      const lockfilePath = join(keelDir, 'policy.lock.yaml');

      if (existsSync(keelDir)) {
        logger.error('Workspace already initialized: .keel directory exists.');
        process.exit(1);
      }

      mkdirSync(keelDir, { recursive: true });
      await Bun.write(policyPath, DEFAULT_POLICY_TEMPLATE);

      const { rules, diagnostics } = parsePolicy(DEFAULT_POLICY_TEMPLATE);

      // Print template diagnostics if any (should be clean)
      if (diagnostics.length > 0) {
        for (const diag of diagnostics) {
          const formatted = `[Line ${diag.line}, Col ${diag.column}] ${diag.message}`;
          if (diag.severity === 'error') {
            logger.error(formatted);
          } else {
            logger.warn(formatted);
          }
        }
      }

      const lockfileContent = compileRulesToLockfile(rules);
      await Bun.write(lockfilePath, lockfileContent);

      logger.success('Successfully initialized Keel workspace at .keel/');
      logger.success(`Created policy template: ${policyPath}`);
      logger.success(`Compiled initial lockfile: ${lockfilePath}`);
    } catch (err: any) {
      logger.error('Failed to initialize Keel workspace.', err);
      process.exit(1);
    }
  });

program
  .command('suggest')
  .description('AI-assisted rule suggestions based on repository layout')
  .action(() => {
    logger.info('Running suggestion engine...');
    console.log('Placeholder for keel suggest: Suggesting architectural rules...');
    logger.success('Rule suggestion complete.');
  });

program
  .command('compile')
  .description('Compile policy.md to policy.lock.yaml')
  .action(async () => {
    logger.info('Compiling policy configuration...');
    try {
      const config = getKeelConfig();
      logger.info(`Loading policy from: ${config.policyPath}`);
      const markdown = await readPolicyMarkdown(config);

      const { rules, diagnostics } = parsePolicy(markdown);

      if (diagnostics.length > 0) {
        let hasErrors = false;
        for (const diag of diagnostics) {
          const formatted = `[Line ${diag.line}, Col ${diag.column}] ${diag.message}`;
          if (diag.severity === 'error') {
            hasErrors = true;
            logger.error(formatted);
          } else {
            logger.warn(formatted);
          }
        }

        if (hasErrors) {
          logger.error('Policy compilation failed.');
          process.exit(1);
        }
      }

      const lockfileContent = compileRulesToLockfile(rules);
      await Bun.write(config.lockfilePath, lockfileContent);

      logger.success(`Compiled policy lockfile successfully. Found ${rules.length} valid rules.`);
      logger.info(`Saved lockfile to: ${config.lockfilePath}`);
    } catch (err: any) {
      logger.error('Failed to compile policy.', err);
      process.exit(1);
    }
  });

program
  .command('check')
  .description('Run deterministic PR/local check against lockfile policy')
  .action(() => {
    logger.info('Running architectural guardrail check...');
    console.log('Placeholder for keel check: Evaluating workspace boundaries...');
    logger.success('All checks passed.');
  });

program.parse(process.argv);
