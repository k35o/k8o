import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const srcDir = import.meta.dirname;

const IMPORT_PATTERN =
  /(?:\bfrom\s+|\bimport\s*\(\s*|^import\s+)['"]([^'"]+)['"]/gmu;

const FORBIDDEN_PACKAGE = /^(?:ai|@ai-sdk\/.+|@modelcontextprotocol\/.+)$/u;
const FORBIDDEN_MODULE = /(?:^|\/)(?:mcp-tools|cron-routes|mcp)\.ts$/u;

const resolveRelative = (from: string, specifier: string): string | null =>
  [`${specifier}.ts`, `${specifier}/index.ts`, specifier]
    .map((candidate) => join(dirname(from), candidate))
    .find((candidate) => candidate.endsWith('.ts') && existsSync(candidate)) ??
  null;

const reachableImports = (
  entry: string,
): { modules: string[]; packages: string[] } => {
  const modules = new Set<string>();
  const packages = new Set<string>();
  const queue = [join(srcDir, entry)];
  for (const file of queue) {
    if (modules.has(file)) {
      continue;
    }
    modules.add(file);
    for (const [, specifier = ''] of readFileSync(file, 'utf8').matchAll(
      IMPORT_PATTERN,
    )) {
      if (!specifier.startsWith('.')) {
        packages.add(specifier);
        continue;
      }
      const resolved = resolveRelative(file, specifier);
      if (resolved !== null) {
        queue.push(resolved);
      }
    }
  }
  return {
    modules: [...modules].map((file) => relative(srcDir, file)),
    packages: [...packages],
  };
};

describe('入口のモジュールがたどる import', () => {
  describe('正常系', () => {
    // main と ai はこれらの型を読むので、MCP・cron・AI SDK を混ぜると、その型検査に巻き込まれる
    it.each(['public.ts', 'owner.ts', 'build-data.ts'])(
      '%s からは MCP・cron・AI SDK に届かない',
      (entry) => {
        const { modules, packages } = reachableImports(entry);
        expect([
          ...modules.filter((file) => FORBIDDEN_MODULE.test(file)),
          ...packages.filter((name) => FORBIDDEN_PACKAGE.test(name)),
        ]).toStrictEqual([]);
      },
    );
  });
});
