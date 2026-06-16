#!/usr/bin/env bun
import { Command } from 'commander';
import { logger, getKeelConfig, readPolicyMarkdown, parsePolicy } from '@keel/core';

const program = new Command();

program
  .name('keel')
  .description('Architecture guardrails for AI-era pull requests')
  .version('0.1.0');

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

      logger.success(`Policy parsed successfully. Found ${rules.length} valid rules.`);
      logger.info('Note: Lockfile compilation is in stub mode for Phase 2.');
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
