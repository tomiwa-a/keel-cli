import { describe, expect, it, beforeAll, afterAll } from 'bun:test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  typescriptAnalyzer,
  registerLanguageAnalyzer,
  buildDependencyGraph,
  type LanguageAnalyzer,
} from './import-analyzer';

describe('Import Analyzer - TS/JS Extractor', () => {
  it('should extract ES imports, dynamic imports, and require statements', () => {
    const code = `
      import { foo } from "./foo";
      import bar from '@/server/bar';
      
      async function load() {
        const module = await import("./dynamic-module");
      }
      
      const legacy = require("./legacy-require");
    `;

    const imports = typescriptAnalyzer.extractImports(code, 'src/app.ts');
    expect(imports).toContain('./foo');
    expect(imports).toContain('@/server/bar');
    expect(imports).toContain('./dynamic-module');
    expect(imports).toContain('./legacy-require');
    expect(imports).toHaveLength(4);
  });
});

describe('Import Analyzer - Pluggable Registry & Graph Builder', () => {
  const sandboxDir = join(import.meta.dir, 'sandbox-import-test');

  beforeAll(() => {
    mkdirSync(sandboxDir, { recursive: true });
    // Write mock ts files
    writeFileSync(join(sandboxDir, 'utils.ts'), 'export const val = 42;');
    writeFileSync(
      join(sandboxDir, 'index.ts'),
      'import { val } from "./utils";\nimport { existsSync } from "node:fs";\nimport { stringify } from "yaml";',
    );
  });

  afterAll(() => {
    rmSync(sandboxDir, { recursive: true, force: true });
  });

  it('should build dependency graph resolving local files while excluding node/external modules', async () => {
    const files = [join(sandboxDir, 'index.ts'), join(sandboxDir, 'utils.ts')];

    const graph = await buildDependencyGraph(files, sandboxDir);

    // index.ts should import utils.ts (resolved as relative path "utils.ts")
    // node:fs and yaml should be excluded because they are external node / npm libraries
    expect(graph['index.ts']).toEqual(['utils.ts']);

    // utils.ts should have no imports
    expect(graph['utils.ts']).toEqual([]);
  });

  it('should support registering a custom language analyzer', async () => {
    const customAnalyzer: LanguageAnalyzer = {
      supportedExtensions: ['.custom'],
      extractImports(codeContent) {
        // e.g. custom syntax like: REQUIRE "file"
        const matches = [...codeContent.matchAll(/REQUIRE\s+"([^"]+)"/g)];
        return matches.map((m) => m[1]);
      },
      resolveImportPath(importPath, parentFilePath) {
        return join(dirname(parentFilePath), importPath + '.custom');
      },
    };

    registerLanguageAnalyzer(customAnalyzer);

    const testFile = join(sandboxDir, 'main.custom');
    writeFileSync(testFile, 'REQUIRE "dependency"');
    writeFileSync(join(sandboxDir, 'dependency.custom'), 'content');

    const graph = await buildDependencyGraph([testFile], sandboxDir);
    expect(graph['main.custom']).toEqual(['dependency.custom']);
  });
});

// Small helper for test compiler dirname resolver
function dirname(path: string): string {
  return path.substring(0, path.lastIndexOf('/'));
}
