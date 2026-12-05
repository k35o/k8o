import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

const repoRoot = join(cwd(), '../..');
const workflowsDir = join(repoRoot, '.github/workflows');

const buildConfigs = [
  join(repoRoot, 'turbo.json'),
  join(cwd(), 'turbo.json'),
  ...readdirSync(workflowsDir).map((name) => join(workflowsDir, name)),
];

const sourceFiles = readdirSync(join(cwd(), 'src'), {
  recursive: true,
  encoding: 'utf8',
}).filter((file) => /\.tsx?$/u.test(file) && !file.endsWith('.test.ts'));

describe('GitHub のトークンの環境変数', () => {
  describe('正常系', () => {
    // Sensitive でない値は、prebuilt の vercel pull が依存のコードも動くビルドの runner に書き出す。実行時にだけ読む
    it('GITHUB_READ_TOKEN を turbo.json と workflow に書かない', () => {
      expect(
        buildConfigs.filter((file) =>
          readFileSync(file, 'utf8').includes('GITHUB_READ_TOKEN'),
        ),
      ).toStrictEqual([]);
    });

    it('ai のコードは Actions のトークンの名前の GITHUB_TOKEN を読まない', () => {
      expect(
        sourceFiles.filter((file) =>
          /\bGITHUB_TOKEN\b/u.test(
            readFileSync(join(cwd(), 'src', file), 'utf8'),
          ),
        ),
      ).toStrictEqual([]);
    });
  });
});
