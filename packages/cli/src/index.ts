#!/usr/bin/env bun
import { Command } from 'commander';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  logger,
  getKeelConfig,
  readPolicyMarkdown,
  readPolicyLock,
  parsePolicy,
  compileRulesToLockfile,
  checkPolicy,
  getChangedFiles,
  getBranchName,
  getLastCommit,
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
  .option('--title <title>', 'Override PR/Commit title to check')
  .option('--body <body>', 'Override PR/Commit body/description to check')
  .option('--branch <branch>', 'Override branch name to check')
  .action(async (options) => {
    logger.info('Running architectural guardrail check...');
    try {
      const config = getKeelConfig();
      logger.info(`Loading compiled policy: ${config.lockfilePath}`);
      const lockfileText = await readPolicyLock(config);
      const lockfile = parse(lockfileText);
      const rules = lockfile.rules || [];

      logger.info('Querying Git for workspace metadata...');
      const changedFiles = getChangedFiles();
      const gitBranch = getBranchName();
      const gitCommit = getLastCommit();

      const metadata = {
        title: options.title || gitCommit.title,
        body: options.body || gitCommit.body,
        branchName: options.branch || gitBranch,
        changedFiles,
      };

      logger.info(`Branch: ${metadata.branchName}`);
      logger.info(`Title:  "${metadata.title}"`);
      logger.info(`Files:  ${metadata.changedFiles.length} file(s) modified`);

      if (metadata.changedFiles.length > 0) {
        logger.debug(`Modified files:\n${metadata.changedFiles.map((f) => `  - ${f}`).join('\n')}`);
      }

      const { violations } = await checkPolicy(metadata, rules);

      if (violations.length === 0) {
        logger.success('All architectural guardrails passed.');
        return;
      }

      let hasBlockers = false;
      for (const violation of violations) {
        const fileInfo = violation.file ? ` (File: ${violation.file})` : '';
        const formatted = `[${violation.ruleName}] ${violation.message}${fileInfo}`;

        if (violation.severity === 'blocker') {
          hasBlockers = true;
          logger.error(`BLOCKER: ${formatted}`);
        } else if (violation.severity === 'warning') {
          logger.warn(`WARNING: ${formatted}`);
        } else {
          logger.info(`INFO: ${formatted}`);
        }
      }

      if (hasBlockers) {
        logger.error('Keel check failed: Architectural blockers detected.');
        process.exit(1);
      } else {
        logger.success('All blocker guardrails passed (warnings/info checks completed).');
      }
    } catch (err: any) {
      logger.error('Failed to run architectural checks.', err);
      process.exit(1);
    }
  });

program.parse(process.argv);
