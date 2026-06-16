/* eslint-disable @typescript-eslint/no-explicit-any */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import type { Rule, RuleType, Severity, Diagnostic, ParseResult } from './types';

function getRawText(node: any): string {
  if (!node) return '';
  if (node.value !== undefined) return node.value;
  if (node.children) {
    return node.children.map((c: any) => getRawText(c)).join('');
  }
  return '';
}

function getListItems(node: any): string[] {
  const items: string[] = [];
  if (node.type === 'list' && node.children) {
    for (const listItem of node.children) {
      if (listItem.type === 'listItem' && listItem.children) {
        let text = listItem.children
          .map((c: any) => getRawText(c))
          .join('')
          .trim();
        if (text) {
          // Strip enclosing quotes if any (e.g. "*.test.ts" -> *.test.ts)
          text = text.replace(/^["']|["']$/g, '').trim();
          items.push(text);
        }
      }
    }
  }
  return items;
}

export function parseMarkdownPolicy(markdown: string): ParseResult {
  const processor = unified().use(remarkParse);
  const ast: any = processor.parse(markdown);

  const rules: Rule[] = [];
  const diagnostics: Diagnostic[] = [];

  const children = ast.children || [];
  let currentRule: any = null;
  let lastLabel = '';

  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    const nodeLine = node.position?.start?.line || 1;

    // Start a new rule when we see an H2 heading starting with "Rule:"
    if (node.type === 'heading' && node.depth === 2) {
      const headingText = getRawText(node).trim();
      const match = headingText.match(/^rule:\s*(.+)$/i);

      if (match) {
        if (currentRule) {
          rules.push(currentRule);
        }
        currentRule = {
          name: match[1].trim(),
          lineStart: nodeLine,
        };
        lastLabel = '';
        continue;
      }
    }

    // Process nodes inside a rule block
    if (currentRule) {
      if (node.type === 'heading' && node.depth === 2) {
        // This is a new rule start, handled above
        continue;
      }

      if (node.type === 'paragraph') {
        const text = getRawText(node).trim();
        const lines = text.split('\n').map((l) => l.trim());
        let inMessage = false;

        for (const line of lines) {
          if (lastLabel === 'message' || inMessage) {
            currentRule.message = currentRule.message ? `${currentRule.message}\n${line}` : line;
            continue;
          }

          // 1. Check for key-value property: Type
          const typeMatch = line.match(/^type:\s*([a-zA-Z-]+)/i);
          if (typeMatch) {
            currentRule.type = typeMatch[1].trim().toLowerCase() as RuleType;
            lastLabel = '';
            continue;
          }

          // 2. Check for key-value property: Severity
          const severityMatch = line.match(/^severity:\s*([a-zA-Z]+)/i);
          if (severityMatch) {
            currentRule.severity = severityMatch[1].trim().toLowerCase() as Severity;
            lastLabel = '';
            continue;
          }

          // 3. Check for Message section
          const messageMatch = line.match(/^message:\s*(.*)/i);
          if (messageMatch) {
            currentRule.message = messageMatch[1].trim();
            lastLabel = 'message';
            inMessage = true;
            continue;
          }

          // 4. Update last label for potential list item properties
          const lowerLine = line.toLowerCase();
          if (lowerLine.startsWith('from:')) {
            lastLabel = 'from';
          } else if (lowerLine.startsWith('forbidden:')) {
            lastLabel = 'forbidden';
          } else if (lowerLine.startsWith('files:')) {
            lastLabel = 'files';
          } else if (lowerLine.startsWith('allowed:')) {
            lastLabel = 'allowed';
          } else if (lowerLine.startsWith('require:')) {
            lastLabel = 'require';
          } else if (lowerLine.startsWith('convention:')) {
            lastLabel = 'convention';
          } else if (lowerLine.startsWith('when changed:')) {
            lastLabel = 'whenchanged';
          } else if (lowerLine.startsWith('require one of:')) {
            lastLabel = 'requireoneof';
          } else if (lowerLine.startsWith('when pr title contains:')) {
            lastLabel = 'whentitlecontains';
          }
        }
        continue;
      }

      if (node.type === 'list') {
        const items = getListItems(node);
        if (lastLabel) {
          switch (lastLabel) {
            case 'from':
              currentRule.from = items;
              break;
            case 'forbidden':
              currentRule.forbidden = items;
              break;
            case 'files':
              currentRule.files = items;
              break;
            case 'allowed':
              currentRule.allowed = items;
              break;
            case 'require':
              currentRule.require = items;
              break;
            case 'convention':
              // Convention can be a string or a list of strings
              currentRule.convention = items.length === 1 ? items[0] : items;
              break;
            case 'whenchanged':
              currentRule.whenChanged = items;
              break;
            case 'requireoneof':
              currentRule.requireOneOf = items;
              break;
            case 'whentitlecontains':
              currentRule.whenTitleContains = items;
              break;
            default:
              break;
          }
        }
        continue;
      }
    }
  }

  // Push final rule if any
  if (currentRule) {
    rules.push(currentRule);
  }

  return {
    rules: rules as Rule[],
    diagnostics,
  };
}
