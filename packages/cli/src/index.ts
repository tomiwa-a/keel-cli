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
  verifySignature,
  parsePullRequestWebhook,
  fetchPrChangedFiles,
  createOrUpdateCheckRun,
  generateReviewMarkdown,
  upsertPrComment,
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

program
  .command('server')
  .description('Start the GitHub App webhook ingestion HTTP server')
  .option('--port <port>', 'Port to listen on', '3000')
  .option('--host <host>', 'Host to bind to', '0.0.0.0')
  .action(async (options) => {
    const port = parseInt(options.port, 10);
    const host = options.host;

    logger.info(`Starting Keel Webhook Server on http://${host}:${port}...`);
    logger.info('Press Ctrl+C to terminate.');

    const secret = process.env.GITHUB_APP_WEBHOOK_SECRET;
    const token = process.env.GITHUB_TOKEN;

    if (!secret) {
      logger.warn(
        'GITHUB_APP_WEBHOOK_SECRET environment variable is not defined. Webhook signature checking is disabled.',
      );
    }

    Bun.serve({
      port,
      hostname: host,
      async fetch(req) {
        const url = new URL(req.url);

        // Simple health check
        if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
          return Response.json({ status: 'ok', service: 'keel-webhook-server' });
        }

        if (req.method === 'POST' && url.pathname === '/webhook') {
          try {
            const rawBody = await req.text();

            // Signature verification
            if (secret) {
              const signatureHeader = req.headers.get('x-hub-signature-256');
              if (!verifySignature(rawBody, signatureHeader, secret)) {
                logger.error('Unauthorized webhook request: Invalid signature.');
                return new Response('Unauthorized: Invalid signature', { status: 401 });
              }
            }

            const event = req.headers.get('x-github-event');
            if (event !== 'pull_request') {
              logger.info(`Ignored GitHub event: ${event}`);
              return Response.json({ status: 'ignored', reason: 'Not a pull_request event' });
            }

            const payload = JSON.parse(rawBody);
            const metadata = parsePullRequestWebhook(payload);

            if (!metadata) {
              logger.error('Failed to parse webhook payload metadata.');
              return new Response('Bad Request: Invalid payload metadata', { status: 400 });
            }

            logger.info(
              `Received pull request webhook event: [${metadata.action}] PR #${metadata.number} (${metadata.owner}/${metadata.repo})`,
            );

            // Only run checks for opened, synchronize (push to branch), or reopened events
            const relevantActions = ['opened', 'synchronize', 'reopened'];
            if (!relevantActions.includes(metadata.action)) {
              logger.info(`Ignored pull request action: ${metadata.action}`);
              return Response.json({
                status: 'ignored',
                reason: `Pull request action '${metadata.action}' is not analyzed`,
              });
            }

            // Create check run on GitHub (if token is available)
            let checkRunId: number | undefined;
            if (token) {
              try {
                checkRunId = await createOrUpdateCheckRun({
                  owner: metadata.owner,
                  repo: metadata.repo,
                  commitSha: metadata.commitSha,
                  token,
                  status: 'in_progress',
                });
                logger.info(`Created GitHub check run: ${checkRunId}`);
              } catch (err) {
                logger.warn(`Failed to initialize GitHub check run: ${err}`);
              }
            }

            logger.info(`Fetching changed files for PR #${metadata.number} using GitHub API...`);
            const changedFiles = await fetchPrChangedFiles(
              metadata.owner,
              metadata.repo,
              metadata.number,
              token,
            );
            logger.info(`Fetched ${changedFiles.length} changed file(s).`);

            const keelConfig = getKeelConfig();
            logger.info(`Loading policy lockfile: ${keelConfig.lockfilePath}`);
            const lockfileText = await readPolicyLock(keelConfig);
            const lockfile = parse(lockfileText);
            const rules = lockfile.rules || [];

            const prContext = {
              title: metadata.title,
              body: metadata.body,
              branchName: metadata.branchName,
              changedFiles,
            };

            logger.info(`Evaluating ${rules.length} policy rules...`);
            const { violations } = await checkPolicy(prContext, rules);

            if (violations.length === 0) {
              logger.success('All architectural guardrails passed.');
            } else {
              for (const violation of violations) {
                const fileInfo = violation.file ? ` (File: ${violation.file})` : '';
                const formatted = `[${violation.ruleName}] ${violation.message}${fileInfo}`;
                if (violation.severity === 'blocker') {
                  logger.error(`BLOCKER: ${formatted}`);
                } else if (violation.severity === 'warning') {
                  logger.warn(`WARNING: ${formatted}`);
                } else {
                  logger.info(`INFO: ${formatted}`);
                }
              }
            }

            // Finalize check run and upsert review comment on GitHub
            if (token) {
              const conclusion = violations.some((v) => v.severity === 'blocker')
                ? 'failure'
                : 'success';
              try {
                if (checkRunId) {
                  await createOrUpdateCheckRun({
                    owner: metadata.owner,
                    repo: metadata.repo,
                    commitSha: metadata.commitSha,
                    token,
                    status: 'completed',
                    conclusion,
                    violations,
                    checkRunId,
                  });
                  logger.info(
                    `Finalized GitHub check run: ${checkRunId} with conclusion: ${conclusion}`,
                  );
                }
              } catch (err) {
                logger.warn(`Failed to complete GitHub check run: ${err}`);
              }

              try {
                const commentBody = generateReviewMarkdown(violations);
                await upsertPrComment({
                  owner: metadata.owner,
                  repo: metadata.repo,
                  prNumber: metadata.number,
                  token,
                  body: commentBody,
                });
                logger.info(`Upserted GitHub pull request review comment.`);
              } catch (err) {
                logger.warn(`Failed to upsert GitHub PR comment: ${err}`);
              }
            }

            return Response.json({ status: 'completed', violations });
          } catch (err: any) {
            logger.error('Error handling webhook payload:', err);
            return new Response(`Internal Server Error: ${err.message}`, { status: 500 });
          }
        }

        return new Response('Not Found', { status: 404 });
      },
    });
  });

program.parse(process.argv);
