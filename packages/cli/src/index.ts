#!/usr/bin/env bun
import { Command } from 'commander';
import { logger } from '@keel/core';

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
  .action(() => {
    logger.info('Compiling policy configuration...');
    console.log('Placeholder for keel compile: Compiling policy.md -> policy.lock.yaml...');
    logger.success('Policy compilation successful.');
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
