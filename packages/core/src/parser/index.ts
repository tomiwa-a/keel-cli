import { parseMarkdownPolicy } from './markdown-parser';
import { validateRules } from './validator';
import type { ParseResult } from './types';

export * from './types';
export * from './markdown-parser';
export * from './validator';
export * from './import-analyzer';

/**
 * Parses a markdown policy file and validates the parsed rules.
 * Returns both the valid rules and any diagnostics (errors/warnings) found during parsing/validation.
 */
export function parsePolicy(markdown: string): ParseResult {
  const rawParsed = parseMarkdownPolicy(markdown);
  return validateRules(rawParsed);
}
