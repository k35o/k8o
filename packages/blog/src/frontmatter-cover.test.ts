import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getFrontmatter } from './frontmatter.ts';
import type { Cover } from './frontmatter.ts';

describe('getFrontmatter の cover', () => {
  let dir = '';

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'frontmatter-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const readCover = async (lines: readonly string[]): Promise<Cover> => {
    const path = join(dir, 'article.mdx');
    await writeFile(
      path,
      [
        '---',
        'title: テスト記事',
        'description: 説明文',
        "createdAt: '2026-03-01'",
        "updatedAt: '2026-03-02'",
        ...lines,
        '---',
        '本文',
      ].join('\n'),
    );
    return (await getFrontmatter(path)).cover;
  };

  describe('正常系', () => {
    it('コードを、末尾の改行を落として言語と一緒に返す', async () => {
      await expect(
        readCover([
          'cover:',
          '  lang: css',
          '  code: |',
          '    time {',
          '      user-select: none;',
          '    }',
        ]),
      ).resolves.toStrictEqual({
        kind: 'code',
        lang: 'css',
        code: 'time {\n  user-select: none;\n}',
      });
    });

    it('画像を返す', async () => {
      await expect(
        readCover(['cover:', '  image: cover.png']),
      ).resolves.toStrictEqual({ kind: 'image' });
    });
  });

  describe('異常系', () => {
    it('cover の無い記事は、書き方を添えたエラーを投げる', async () => {
      await expect(readCover([])).rejects.toThrow(
        'cover には、code と lang の組か image のどちらか1つを書く',
      );
    });

    it.each([
      { what: 'どちらも無い', lines: ['cover: {}'] },
      {
        what: 'コードと画像の両方がある',
        lines: ['cover:', '  image: cover.png', '  lang: js', '  code: a;'],
      },
      { what: '言語の無いコードの', lines: ['cover:', '  code: a;'] },
      { what: 'コードの無い言語だけの', lines: ['cover:', '  lang: js'] },
      { what: 'cover.png でない画像の', lines: ['cover:', '  image: a.png'] },
    ])('$what cover はエラーを投げる', async ({ lines }) => {
      await expect(readCover(lines)).rejects.toThrow('Invalid frontmatter');
    });
  });
});
