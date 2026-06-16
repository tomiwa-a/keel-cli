import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { logger } from '../logger';

export interface LanguageAnalyzer {
  supportedExtensions: string[];
  extractImports(codeContent: string, filePath: string): string[];
  resolveImportPath(
    importPath: string,
    parentFilePath: string,
    workspaceRoot: string,
  ): string | null;
}

const REQUIRE_REGEX = /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

export const typescriptAnalyzer: LanguageAnalyzer = {
  supportedExtensions: ['.ts', '.tsx', '.js', '.jsx'],

  extractImports(codeContent: string, filePath: string): string[] {
    const ext = extname(filePath).toLowerCase();
    const loader = (ext === '.tsx' || ext === '.jsx' ? 'tsx' : 'ts') as 'ts' | 'tsx';

    const transpiler = new Bun.Transpiler({ loader });
    const scanned = transpiler.scan(codeContent);
    const importsSet = new Set<string>();

    if (scanned.imports) {
      for (const imp of scanned.imports) {
        if (imp.path) {
          importsSet.add(imp.path);
        }
      }
    }

    let match;
    REQUIRE_REGEX.lastIndex = 0;
    while ((match = REQUIRE_REGEX.exec(codeContent)) !== null) {
      importsSet.add(match[1]);
    }

    return Array.from(importsSet);
  },

  resolveImportPath(
    importPath: string,
    parentFilePath: string,
    workspaceRoot: string,
  ): string | null {
    try {
      const parentDir = dirname(parentFilePath);
      const resolvedPath = Bun.resolveSync(importPath, parentDir);

      // Filter out node_modules and external modules outside the workspace root
      if (resolvedPath.includes('/node_modules/') || !resolvedPath.startsWith(workspaceRoot)) {
        return null;
      }

      return resolvedPath;
    } catch {
      return null;
    }
  },
};

const analyzers: LanguageAnalyzer[] = [typescriptAnalyzer];

export function registerLanguageAnalyzer(analyzer: LanguageAnalyzer): void {
  analyzers.push(analyzer);
}

export function getAnalyzerForFile(filePath: string): LanguageAnalyzer | null {
  const ext = extname(filePath).toLowerCase();
  return analyzers.find((a) => a.supportedExtensions.includes(ext)) || null;
}

export async function buildDependencyGraph(
  changedFiles: string[],
  workspaceRoot: string = process.cwd(),
): Promise<Record<string, string[]>> {
  const graph: Record<string, string[]> = {};

  for (const file of changedFiles) {
    const absoluteFilePath = isAbsolute(file) ? file : resolve(workspaceRoot, file);
    if (!existsSync(absoluteFilePath)) {
      continue;
    }

    const analyzer = getAnalyzerForFile(absoluteFilePath);
    if (!analyzer) {
      continue;
    }

    try {
      const code = await Bun.file(absoluteFilePath).text();
      const rawImports = analyzer.extractImports(code, absoluteFilePath);

      const resolvedImports: string[] = [];
      for (const imp of rawImports) {
        const resolved = analyzer.resolveImportPath(imp, absoluteFilePath, workspaceRoot);
        if (resolved) {
          const relativePath = resolved.replace(workspaceRoot + '/', '');
          resolvedImports.push(relativePath);
        }
      }

      const relativeFileKey = file.replace(workspaceRoot + '/', '');
      graph[relativeFileKey] = resolvedImports;
    } catch (err) {
      logger.debug(`Failed to analyze file dependencies for: ${file}. Error: ${err}`);
    }
  }

  return graph;
}
